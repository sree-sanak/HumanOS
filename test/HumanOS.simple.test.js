const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("HumanOS - Core Functionality", function () {
  let humanOS;
  let mockUSDC;
  let uniswapFactory;
  let uniswapRouter;
  let owner;
  let company;
  let user1;
  let challenger;

  const SUBMITTER_STAKE = ethers.parseEther("10");
  const CHALLENGER_STAKE = ethers.parseEther("15");
  const CHALLENGE_PERIOD = 24 * 60 * 60; // 24 hours
  const INITIAL_FUNDING = ethers.parseEther("100");

  beforeEach(async function () {
    [owner, company, user1, challenger] = await ethers.getSigners();

    // Deploy mock USDC
    const MockUSDC = await ethers.getContractFactory("MockUSDC");
    mockUSDC = await MockUSDC.deploy();
    await mockUSDC.waitForDeployment();

    // Deploy Uniswap contracts
    const UniswapV2Factory = await ethers.getContractFactory("UniswapV2Factory");
    uniswapFactory = await UniswapV2Factory.deploy(owner.address);
    await uniswapFactory.waitForDeployment();

    const WETH = await ethers.getContractFactory("WETH");
    const weth = await WETH.deploy();
    await weth.waitForDeployment();

    const UniswapV2Router02 = await ethers.getContractFactory("UniswapV2Router02");
    uniswapRouter = await UniswapV2Router02.deploy(
      await uniswapFactory.getAddress(),
      await weth.getAddress()
    );
    await uniswapRouter.waitForDeployment();

    // Deploy HumanOS
    const HumanOS = await ethers.getContractFactory("HumanOS");
    humanOS = await HumanOS.deploy(
      await uniswapFactory.getAddress(),
      await uniswapRouter.getAddress(),
      await mockUSDC.getAddress()
    );
    await humanOS.waitForDeployment();

    // Mint USDC to test accounts
    await mockUSDC.mint(company.address, ethers.parseEther("10000"));
    await mockUSDC.mint(user1.address, ethers.parseEther("1000"));
    await mockUSDC.mint(challenger.address, ethers.parseEther("1000"));

    // Approve HumanOS to spend USDC
    await mockUSDC.connect(company).approve(await humanOS.getAddress(), ethers.parseEther("10000"));
    await mockUSDC.connect(user1).approve(await humanOS.getAddress(), ethers.parseEther("1000"));
    await mockUSDC.connect(challenger).approve(await humanOS.getAddress(), ethers.parseEther("1000"));
  });

  describe("Action Type Creation", function () {
    it("Should create a new action type", async function () {
      const actionType = "bottle_opening";
      
      const tx = await humanOS.connect(company).requestNewActionType(actionType, INITIAL_FUNDING);
      await tx.wait();

      // Check action token was created
      const tokenAddress = await humanOS.actionTokens(actionType);
      expect(tokenAddress).to.not.equal(ethers.ZeroAddress);

      // Check liquidity pool was created
      const poolAddress = await humanOS.liquidityPools(actionType);
      expect(poolAddress).to.not.equal(ethers.ZeroAddress);
    });
  });

  describe("Video Submission with Immediate Token Minting", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
    });

    it("Should mint tokens immediately upon video submission", async function () {
      const actionType = "bottle_opening";
      const videoHash = "QmXxx123";
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens(actionType);
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Submit video
      const tx = await humanOS.connect(user1).submitVideo(actionType, videoHash);
      await tx.wait();

      // Check token was minted immediately
      const balance = await actionToken.balanceOf(user1.address);
      expect(balance).to.equal(ethers.parseEther("1"));

      // Check tokens are locked
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(ethers.parseEther("1"));
    });

    it("Should prevent transfers while tokens are locked", async function () {
      const actionType = "bottle_opening";
      const videoHash = "QmXxx123";
      
      const tokenAddress = await humanOS.actionTokens(actionType);
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Submit video to get locked tokens
      await humanOS.connect(user1).submitVideo(actionType, videoHash);

      // Try to transfer - should fail
      try {
        await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.5"));
        expect.fail("Transfer should have failed");
      } catch (error) {
        expect(error.message).to.include("Cannot transfer while tokens are locked");
      }
    });
  });

  describe("Token Unlocking", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
    });

    it("Should unlock tokens after challenge period", async function () {
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Unlock tokens
      const tx = await humanOS.connect(user1).unlockTokens(0);
      await tx.wait();

      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Check tokens are unlocked
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(0n);

      // Should be able to transfer now
      const tx2 = await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.5"));
      await tx2.wait();
      
      const balance = await actionToken.balanceOf(challenger.address);
      // Should receive 0.5 tokens minus 0.3% fee
      const expectedAmount = ethers.parseEther("0.5") * 9970n / 10000n; // 99.7% of 0.5
      expect(balance).to.equal(expectedAmount);
    });

    it("Should return stake when unlocking tokens", async function () {
      const initialBalance = await mockUSDC.balanceOf(user1.address);
      
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Unlock tokens
      await humanOS.connect(user1).unlockTokens(0);
      
      const finalBalance = await mockUSDC.balanceOf(user1.address);
      expect(finalBalance - initialBalance).to.equal(SUBMITTER_STAKE);
    });
  });

  describe("Challenge Mechanism", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
    });

    it("Should allow challenging a submission", async function () {
      const tx = await humanOS.connect(challenger).challengeSubmission(0);
      await tx.wait();

      // Check submission was marked as challenged
      const submission = await humanOS.submissions(0);
      expect(submission.challenged).to.be.true;
      expect(submission.challenger).to.equal(challenger.address);
    });

    it("Should burn tokens if challenger wins", async function () {
      // Challenge the submission
      await humanOS.connect(challenger).challengeSubmission(0);
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      const initialBalance = await actionToken.balanceOf(user1.address);
      expect(initialBalance).to.equal(ethers.parseEther("1"));
      
      // Resolve in favor of challenger
      await humanOS.connect(owner).resolveChallenge(0, false);
      
      // Check tokens were burned
      const finalBalance = await actionToken.balanceOf(user1.address);
      expect(finalBalance).to.equal(0n);
    });

    it("Should unlock tokens if submitter wins", async function () {
      // Challenge the submission
      await humanOS.connect(challenger).challengeSubmission(0);
      
      // Resolve in favor of submitter
      await humanOS.connect(owner).resolveChallenge(0, true);
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Check tokens are unlocked
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(0n);

      // Should be able to transfer now
      const tx = await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.5"));
      await tx.wait();
      
      const balance = await actionToken.balanceOf(challenger.address);
      // Should receive 0.5 tokens minus 0.3% fee
      const expectedAmount = ethers.parseEther("0.5") * 9970n / 10000n; // 99.7% of 0.5
      expect(balance).to.equal(expectedAmount);
    });
  });

  describe("Multiple Submissions", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
    });

    it("Should handle multiple submissions from same user", async function () {
      // Submit multiple videos
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmYyy456");
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Check total balance
      const balance = await actionToken.balanceOf(user1.address);
      expect(balance).to.equal(ethers.parseEther("2"));

      // Check total locked amount
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(ethers.parseEther("2"));

      // Should not be able to transfer any tokens
      try {
        await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.1"));
        expect.fail("Transfer should have failed");
      } catch (error) {
        expect(error.message).to.include("Cannot transfer while tokens are locked");
      }
    });

    it("Should allow transfers only after all tokens are unlocked", async function () {
      // Submit multiple videos
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmYyy456");
      
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Unlock first submission
      await humanOS.connect(user1).unlockTokens(0);
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Should still not be able to transfer (second submission still locked)
      try {
        await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.1"));
        expect.fail("Transfer should have failed");
      } catch (error) {
        expect(error.message).to.include("Cannot transfer while tokens are locked");
      }

      // Unlock second submission
      await humanOS.connect(user1).unlockTokens(1);
      
      // Now transfers should work
      const tx = await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("1"));
      await tx.wait();
      
      const balance = await actionToken.balanceOf(challenger.address);
      // Should receive 1 token minus 0.3% fee
      const expectedAmount = ethers.parseEther("1") * 9970n / 10000n; // 99.7% of 1
      expect(balance).to.equal(expectedAmount);
    });
  });

  describe("Edge Cases", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
    });

    it("Should handle partial unlock and burn correctly", async function () {
      // Submit multiple videos
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmYyy456");
      
      // Challenge one submission
      await humanOS.connect(challenger).challengeSubmission(0);
      
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Unlock the unchallenged submission
      await humanOS.connect(user1).unlockTokens(1);
      
      // Resolve the challenged submission in favor of challenger (burn tokens)
      await humanOS.connect(owner).resolveChallenge(0, false);
      
      // Get ActionToken contract
      const tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      const actionToken = ActionToken.attach(tokenAddress);

      // Check final balance (should have 1 token left)
      const balance = await actionToken.balanceOf(user1.address);
      expect(balance).to.equal(ethers.parseEther("1"));

      // Check no locked tokens remain
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(0n);

      // Should be able to transfer remaining tokens
      const tx = await actionToken.connect(user1).transfer(challenger.address, ethers.parseEther("0.5"));
      await tx.wait();
      
      const challengerBalance = await actionToken.balanceOf(challenger.address);
      // Should receive 0.5 tokens minus 0.3% fee
      const expectedAmount = ethers.parseEther("0.5") * 9970n / 10000n; // 99.7% of 0.5
      expect(challengerBalance).to.equal(expectedAmount);
    });
  });
});