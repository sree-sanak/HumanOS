const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ActionToken", function () {
  let actionToken;
  let humanOS;
  let owner;
  let user1;
  let user2;
  let liquidityPool;

  beforeEach(async function () {
    [owner, user1, user2, liquidityPool] = await ethers.getSigners();

    // Deploy ActionToken with owner as HumanOS contract
    const ActionToken = await ethers.getContractFactory("ActionToken");
    actionToken = await ActionToken.deploy("bottle_opening", owner.address);
    await actionToken.waitForDeployment();

    // Set liquidity pool address
    await actionToken.connect(owner).setLiquidityPool(liquidityPool.address);
  });

  describe("Deployment", function () {
    it("Should set correct action type", async function () {
      expect(await actionToken.actionType()).to.equal("bottle_opening");
    });

    it("Should set correct name and symbol", async function () {
      expect(await actionToken.name()).to.equal("HumanOS-bottle_opening");
      expect(await actionToken.symbol()).to.equal("HOS-bottle_opening");
    });

    it("Should set HumanOS contract as owner", async function () {
      expect(await actionToken.owner()).to.equal(owner.address);
    });

    it("Should set HumanOS contract as fee recipient", async function () {
      expect(await actionToken.humanOSFeeRecipient()).to.equal(owner.address);
    });
  });

  describe("Token Minting", function () {
    it("Should allow owner to mint regular tokens", async function () {
      await actionToken.connect(owner).mint(user1.address, ethers.parseEther("10"));
      
      expect(await actionToken.balanceOf(user1.address)).to.equal(ethers.parseEther("10"));
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(0);
    });

    it("Should allow owner to mint locked tokens", async function () {
      const submissionId = 1;
      const amount = ethers.parseEther("1");
      
      await actionToken.connect(owner).mintLocked(user1.address, amount, submissionId);
      
      expect(await actionToken.balanceOf(user1.address)).to.equal(amount);
      expect(await actionToken.lockedTokens(user1.address, submissionId)).to.equal(amount);
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(amount);
    });

    it("Should not allow non-owner to mint tokens", async function () {
      await expect(actionToken.connect(user1).mint(user2.address, ethers.parseEther("10")))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });

    it("Should not allow non-owner to mint locked tokens", async function () {
      await expect(actionToken.connect(user1).mintLocked(user2.address, ethers.parseEther("1"), 1))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Token Locking and Unlocking", function () {
    beforeEach(async function () {
      // Mint some locked tokens
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("1"), 1);
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("2"), 2);
    });

    it("Should track multiple locked submissions", async function () {
      expect(await actionToken.lockedTokens(user1.address, 1)).to.equal(ethers.parseEther("1"));
      expect(await actionToken.lockedTokens(user1.address, 2)).to.equal(ethers.parseEther("2"));
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(ethers.parseEther("3"));
    });

    it("Should allow owner to unlock tokens", async function () {
      await actionToken.connect(owner).unlockTokens(user1.address, 1);
      
      expect(await actionToken.lockedTokens(user1.address, 1)).to.equal(0);
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(ethers.parseEther("2"));
    });

    it("Should not allow unlocking non-existent locked tokens", async function () {
      await expect(actionToken.connect(owner).unlockTokens(user1.address, 999))
        .to.be.revertedWith("No locked tokens");
    });

    it("Should not allow non-owner to unlock tokens", async function () {
      await expect(actionToken.connect(user1).unlockTokens(user1.address, 1))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Burning Locked Tokens", function () {
    beforeEach(async function () {
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("1"), 1);
    });

    it("Should allow owner to burn locked tokens", async function () {
      const initialBalance = await actionToken.balanceOf(user1.address);
      
      await actionToken.connect(owner).burnLockedTokens(user1.address, 1);
      
      const finalBalance = await actionToken.balanceOf(user1.address);
      expect(initialBalance - finalBalance).to.equal(ethers.parseEther("1"));
      expect(await actionToken.lockedTokens(user1.address, 1)).to.equal(0);
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(0);
    });

    it("Should not allow burning non-existent locked tokens", async function () {
      await expect(actionToken.connect(owner).burnLockedTokens(user1.address, 999))
        .to.be.revertedWith("No locked tokens");
    });

    it("Should not allow non-owner to burn locked tokens", async function () {
      await expect(actionToken.connect(user1).burnLockedTokens(user1.address, 1))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Transfer Restrictions", function () {
    describe("With Locked Tokens", function () {
      beforeEach(async function () {
        // Mint locked tokens to user1
        await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("1"), 1);
        // Also mint some regular tokens
        await actionToken.connect(owner).mint(user1.address, ethers.parseEther("5"));
      });

      it("Should prevent transfer when user has locked tokens", async function () {
        await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
          .to.be.revertedWith("Cannot transfer while tokens are locked");
      });

      it("Should prevent transferFrom when user has locked tokens", async function () {
        await actionToken.connect(user1).approve(user2.address, ethers.parseEther("5"));
        
        await expect(actionToken.connect(user2).transferFrom(user1.address, user2.address, ethers.parseEther("1")))
          .to.be.revertedWith("Cannot transfer while tokens are locked");
      });

      it("Should allow transfers after all tokens are unlocked", async function () {
        // Unlock the locked tokens
        await actionToken.connect(owner).unlockTokens(user1.address, 1);
        
        // Now transfer should work
        await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
          .to.not.be.reverted;
        
        expect(await actionToken.balanceOf(user2.address)).to.be.gt(0);
      });

      it("Should allow transfers after locked tokens are burned", async function () {
        // Burn the locked tokens
        await actionToken.connect(owner).burnLockedTokens(user1.address, 1);
        
        // Now transfer should work
        await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
          .to.not.be.reverted;
        
        expect(await actionToken.balanceOf(user2.address)).to.be.gt(0);
      });
    });

    describe("Without Locked Tokens", function () {
      beforeEach(async function () {
        // Mint regular tokens only
        await actionToken.connect(owner).mint(user1.address, ethers.parseEther("10"));
      });

      it("Should allow normal transfers", async function () {
        await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("5")))
          .to.not.be.reverted;
        
        expect(await actionToken.balanceOf(user2.address)).to.equal(ethers.parseEther("5"));
      });

      it("Should charge 0.3% fee on transfers", async function () {
        const transferAmount = ethers.parseEther("100");
        const expectedFee = transferAmount * 30n / 10000n; // 0.3%
        
        await actionToken.connect(owner).mint(user1.address, transferAmount);
        
        const initialFeeRecipientBalance = await actionToken.balanceOf(owner.address);
        
        await actionToken.connect(user1).transfer(user2.address, transferAmount);
        
        const finalFeeRecipientBalance = await actionToken.balanceOf(owner.address);
        const finalUser2Balance = await actionToken.balanceOf(user2.address);
        
        expect(finalFeeRecipientBalance - initialFeeRecipientBalance).to.equal(expectedFee);
        expect(finalUser2Balance).to.equal(transferAmount - expectedFee);
      });

      it("Should not charge fee when transferring to fee recipient", async function () {
        const transferAmount = ethers.parseEther("100");
        
        await actionToken.connect(owner).mint(user1.address, transferAmount);
        
        await actionToken.connect(user1).transfer(owner.address, transferAmount);
        
        expect(await actionToken.balanceOf(owner.address)).to.equal(transferAmount);
      });

      it("Should not charge fee when owner transfers", async function () {
        const transferAmount = ethers.parseEther("100");
        
        await actionToken.connect(owner).mint(owner.address, transferAmount);
        
        await actionToken.connect(owner).transfer(user1.address, transferAmount);
        
        expect(await actionToken.balanceOf(user1.address)).to.equal(transferAmount);
      });
    });
  });

  describe("Liquidity Pool Management", function () {
    it("Should allow owner to set liquidity pool", async function () {
      const newPool = user2.address;
      
      await actionToken.connect(owner).setLiquidityPool(newPool);
      
      expect(await actionToken.liquidityPool()).to.equal(newPool);
    });

    it("Should not allow setting zero address as liquidity pool", async function () {
      await expect(actionToken.connect(owner).setLiquidityPool(ethers.ZeroAddress))
        .to.be.revertedWith("Invalid pool address");
    });

    it("Should not allow non-owner to set liquidity pool", async function () {
      await expect(actionToken.connect(user1).setLiquidityPool(user2.address))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Fee Recipient Management", function () {
    it("Should allow owner to update fee recipient", async function () {
      await actionToken.connect(owner).setHumanOSFeeRecipient(user1.address);
      
      expect(await actionToken.humanOSFeeRecipient()).to.equal(user1.address);
    });

    it("Should not allow setting zero address as fee recipient", async function () {
      await expect(actionToken.connect(owner).setHumanOSFeeRecipient(ethers.ZeroAddress))
        .to.be.revertedWith("Invalid address");
    });

    it("Should not allow non-owner to update fee recipient", async function () {
      await expect(actionToken.connect(user1).setHumanOSFeeRecipient(user2.address))
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Emergency Functions", function () {
    it("Should allow owner to pause transfers", async function () {
      await actionToken.connect(owner).mint(user1.address, ethers.parseEther("10"));
      
      await actionToken.connect(owner).pause();
      
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("5")))
        .to.be.revertedWithCustomError(actionToken, "EnforcedPause");
    });

    it("Should allow owner to unpause transfers", async function () {
      await actionToken.connect(owner).mint(user1.address, ethers.parseEther("10"));
      await actionToken.connect(owner).pause();
      await actionToken.connect(owner).unpause();
      
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("5")))
        .to.not.be.reverted;
    });

    it("Should not allow non-owner to pause", async function () {
      await expect(actionToken.connect(user1).pause())
        .to.be.revertedWithCustomError(actionToken, "OwnableUnauthorizedAccount");
    });

    it("Should allow owner to burn tokens from contract", async function () {
      await actionToken.connect(owner).mint(await actionToken.getAddress(), ethers.parseEther("10"));
      
      const initialBalance = await actionToken.balanceOf(await actionToken.getAddress());
      
      await actionToken.connect(owner).burnFromContract(ethers.parseEther("5"));
      
      const finalBalance = await actionToken.balanceOf(await actionToken.getAddress());
      expect(initialBalance - finalBalance).to.equal(ethers.parseEther("5"));
    });
  });

  describe("ERC20 Compliance", function () {
    beforeEach(async function () {
      await actionToken.connect(owner).mint(user1.address, ethers.parseEther("100"));
    });

    it("Should support approval mechanism", async function () {
      await actionToken.connect(user1).approve(user2.address, ethers.parseEther("50"));
      
      expect(await actionToken.allowance(user1.address, user2.address)).to.equal(ethers.parseEther("50"));
    });

    it("Should support burning by token holders", async function () {
      const initialSupply = await actionToken.totalSupply();
      
      await actionToken.connect(user1).burn(ethers.parseEther("10"));
      
      const finalSupply = await actionToken.totalSupply();
      expect(initialSupply - finalSupply).to.equal(ethers.parseEther("10"));
    });

    it("Should return correct decimals", async function () {
      expect(await actionToken.decimals()).to.equal(18);
    });
  });

  describe("Multiple Locked Submissions Edge Cases", function () {
    it("Should handle multiple locked submissions correctly", async function () {
      // Mint multiple locked submissions
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("1"), 1);
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("2"), 2);
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("3"), 3);
      
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(ethers.parseEther("6"));
      
      // Transfers should be blocked
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
        .to.be.revertedWith("Cannot transfer while tokens are locked");
      
      // Unlock one submission
      await actionToken.connect(owner).unlockTokens(user1.address, 2);
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(ethers.parseEther("4"));
      
      // Should still be blocked
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
        .to.be.revertedWith("Cannot transfer while tokens are locked");
      
      // Unlock all remaining
      await actionToken.connect(owner).unlockTokens(user1.address, 1);
      await actionToken.connect(owner).unlockTokens(user1.address, 3);
      
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(0);
      
      // Now transfers should work
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
        .to.not.be.reverted;
    });

    it("Should handle partial burning of locked tokens", async function () {
      // Mint multiple locked submissions
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("1"), 1);
      await actionToken.connect(owner).mintLocked(user1.address, ethers.parseEther("2"), 2);
      
      const initialBalance = await actionToken.balanceOf(user1.address);
      
      // Burn one submission
      await actionToken.connect(owner).burnLockedTokens(user1.address, 1);
      
      const finalBalance = await actionToken.balanceOf(user1.address);
      expect(initialBalance - finalBalance).to.equal(ethers.parseEther("1"));
      expect(await actionToken.totalLockedTokens(user1.address)).to.equal(ethers.parseEther("2"));
      
      // Should still be blocked from transferring
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("1")))
        .to.be.revertedWith("Cannot transfer while tokens are locked");
    });
  });
});