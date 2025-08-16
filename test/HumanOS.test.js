const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("HumanOS", function () {
  let humanOS;
  let actionToken;
  let mockUSDC;
  let uniswapFactory;
  let uniswapRouter;
  let owner;
  let company;
  let user1;
  let user2;
  let challenger;

  const SUBMITTER_STAKE = ethers.parseEther("10");
  const CHALLENGER_STAKE = ethers.parseEther("15");
  const CHALLENGE_PERIOD = 24 * 60 * 60; // 24 hours
  const INITIAL_FUNDING = ethers.parseEther("100");

  beforeEach(async function () {
    [owner, company, user1, user2, challenger] = await ethers.getSigners();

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
    await mockUSDC.mint(user2.address, ethers.parseEther("1000"));
    await mockUSDC.mint(challenger.address, ethers.parseEther("1000"));

    // Approve HumanOS to spend USDC
    await mockUSDC.connect(company).approve(await humanOS.getAddress(), ethers.parseEther("10000"));
    await mockUSDC.connect(user1).approve(await humanOS.getAddress(), ethers.parseEther("1000"));
    await mockUSDC.connect(user2).approve(await humanOS.getAddress(), ethers.parseEther("1000"));
    await mockUSDC.connect(challenger).approve(await humanOS.getAddress(), ethers.parseEther("1000"));
  });

  describe("Action Type Creation", function () {
    it("Should create a new action type with liquidity pool", async function () {
      const actionType = "bottle_opening";
      
      await expect(humanOS.connect(company).requestNewActionType(actionType, INITIAL_FUNDING))
        .to.emit(humanOS, "ActionTypeRequested")
        .withArgs(actionType, company.address, INITIAL_FUNDING);

      // Check action token was created
      const tokenAddress = await humanOS.actionTokens(actionType);
      expect(tokenAddress).to.not.equal(ethers.ZeroAddress);

      // Check liquidity pool was created
      const poolAddress = await humanOS.liquidityPools(actionType);
      expect(poolAddress).to.not.equal(ethers.ZeroAddress);

      // Check requester was recorded
      expect(await humanOS.actionRequesters(actionType)).to.equal(company.address);
    });

    it("Should reject duplicate action types", async function () {
      const actionType = "bottle_opening";
      
      await humanOS.connect(company).requestNewActionType(actionType, INITIAL_FUNDING);
      
      await expect(humanOS.connect(company).requestNewActionType(actionType, INITIAL_FUNDING))
        .to.be.revertedWith("Action exists");
    });

    it("Should require minimum 100 USDC funding", async function () {
      await expect(humanOS.connect(company).requestNewActionType("test", ethers.parseEther("50")))
        .to.be.revertedWith("Min 100 USDC");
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
      actionToken = ActionToken.attach(tokenAddress);

      // Submit video
      await expect(humanOS.connect(user1).submitVideo(actionType, videoHash))
        .to.emit(humanOS, "VideoSubmitted")
        .and.to.emit(humanOS, "TokenMinted");

      // Check token was minted immediately
      const balance = await actionToken.balanceOf(user1.address);
      expect(balance).to.equal(ethers.parseEther("1"));

      // Check tokens are locked
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(ethers.parseEther("1"));
    });

    it("Should stake USDC when submitting video", async function () {
      const initialBalance = await mockUSDC.balanceOf(user1.address);
      
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      
      const finalBalance = await mockUSDC.balanceOf(user1.address);
      expect(initialBalance - finalBalance).to.equal(SUBMITTER_STAKE);
    });

    it("Should reject submission for non-existent action type", async function () {
      await expect(humanOS.connect(user1).submitVideo("invalid_action", "QmXxx123"))
        .to.be.revertedWith("No action");
    });
  });

  describe("Token Locking Mechanism", function () {
    let tokenAddress;
    let actionToken;

    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      actionToken = ActionToken.attach(tokenAddress);
      
      // Submit video to get locked tokens
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
    });

    it("Should prevent transfers while tokens are locked", async function () {
      // Try to transfer to another user
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("0.5")))
        .to.be.revertedWith("Cannot transfer while tokens are locked");
    });

    it("Should prevent transferFrom while tokens are locked", async function () {
      // Approve user2 to spend tokens
      await actionToken.connect(user1).approve(user2.address, ethers.parseEther("1"));
      
      // Try to transferFrom
      await expect(actionToken.connect(user2).transferFrom(user1.address, user2.address, ethers.parseEther("0.5")))
        .to.be.revertedWith("Cannot transfer while tokens are locked");
    });

    it("Should allow transfers after tokens are unlocked", async function () {
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Unlock tokens
      await humanOS.connect(user1).unlockTokens(0);
      
      // Now transfer should work
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("0.5")))
        .to.not.be.reverted;
      
      expect(await actionToken.balanceOf(user2.address)).to.be.gt(0);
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

    it("Should not allow unlocking before challenge period ends", async function () {
      await expect(humanOS.connect(user1).unlockTokens(0))
        .to.be.revertedWith("Challenge period not ended");
    });

    it("Should not allow unlocking if submission was challenged", async function () {
      // Challenge the submission
      await humanOS.connect(challenger).challengeSubmission(0);
      
      // Fast forward past challenge period
      await time.increase(CHALLENGE_PERIOD + 1);
      
      // Try to unlock
      await expect(humanOS.connect(user1).unlockTokens(0))
        .to.be.revertedWith("Submission was challenged");
    });
  });

  describe("Challenge Mechanism", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
    });

    it("Should allow challenging a submission", async function () {
      await expect(humanOS.connect(challenger).challengeSubmission(0))
        .to.emit(humanOS, "VideoChallenged")
        .withArgs(0, challenger.address);
    });

    it("Should require challenger stake", async function () {
      const initialBalance = await mockUSDC.balanceOf(challenger.address);
      
      await humanOS.connect(challenger).challengeSubmission(0);
      
      const finalBalance = await mockUSDC.balanceOf(challenger.address);
      expect(initialBalance - finalBalance).to.equal(CHALLENGER_STAKE);
    });

    it("Should not allow challenging after deadline", async function () {
      await time.increase(CHALLENGE_PERIOD + 1);
      
      await expect(humanOS.connect(challenger).challengeSubmission(0))
        .to.be.revertedWith("Too late");
    });

    it("Should not allow double challenging", async function () {
      await humanOS.connect(challenger).challengeSubmission(0);
      
      await expect(humanOS.connect(user2).challengeSubmission(0))
        .to.be.revertedWith("Already challenged");
    });
  });

  describe("Challenge Resolution", function () {
    let tokenAddress;
    let actionToken;

    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      tokenAddress = await humanOS.actionTokens("bottle_opening");
      const ActionToken = await ethers.getContractFactory("ActionToken");
      actionToken = ActionToken.attach(tokenAddress);
      
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await humanOS.connect(challenger).challengeSubmission(0);
    });

    it("Should unlock tokens if submitter wins challenge", async function () {
      // Resolve in favor of submitter
      await humanOS.connect(owner).resolveChallenge(0, true);
      
      // Check tokens are unlocked
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(0);
      
      // Should be able to transfer now
      await expect(actionToken.connect(user1).transfer(user2.address, ethers.parseEther("0.5")))
        .to.not.be.reverted;
    });

    it("Should burn tokens if challenger wins", async function () {
      const initialBalance = await actionToken.balanceOf(user1.address);
      expect(initialBalance).to.equal(ethers.parseEther("1"));
      
      // Resolve in favor of challenger
      await humanOS.connect(owner).resolveChallenge(0, false);
      
      // Check tokens were burned
      const finalBalance = await actionToken.balanceOf(user1.address);
      expect(finalBalance).to.equal(0);
      
      // Check locked tokens were cleared
      const lockedAmount = await actionToken.totalLockedTokens(user1.address);
      expect(lockedAmount).to.equal(0);
    });

    it("Should distribute stakes correctly when submitter wins", async function () {
      const initialSubmitterBalance = await mockUSDC.balanceOf(user1.address);
      
      // Resolve in favor of submitter
      await humanOS.connect(owner).resolveChallenge(0, true);
      
      const finalSubmitterBalance = await mockUSDC.balanceOf(user1.address);
      // Submitter gets their stake back + 10 USDC from challenger
      expect(finalSubmitterBalance - initialSubmitterBalance).to.equal(SUBMITTER_STAKE + ethers.parseEther("10"));
    });

    it("Should distribute stakes correctly when challenger wins", async function () {
      const initialChallengerBalance = await mockUSDC.balanceOf(challenger.address);
      
      // Resolve in favor of challenger
      await humanOS.connect(owner).resolveChallenge(0, false);
      
      const finalChallengerBalance = await mockUSDC.balanceOf(challenger.address);
      // Challenger gets their stake back + 5 USDC from submitter
      expect(finalChallengerBalance - initialChallengerBalance).to.equal(CHALLENGER_STAKE + ethers.parseEther("5"));
    });

    it("Should only allow owner to resolve challenges", async function () {
      await expect(humanOS.connect(user1).resolveChallenge(0, true))
        .to.be.revertedWithCustomError(humanOS, "OwnableUnauthorizedAccount");
    });

    it("Should not allow resolving twice", async function () {
      await humanOS.connect(owner).resolveChallenge(0, true);
      
      await expect(humanOS.connect(owner).resolveChallenge(0, true))
        .to.be.revertedWith("Already resolved");
    });
  });

  describe("Video Purchase", function () {
    beforeEach(async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      
      // Submit and unlock some videos to have tokens in circulation
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await time.increase(CHALLENGE_PERIOD + 1);
      await humanOS.connect(user1).unlockTokens(0);
    });

    it("Should allow companies to purchase video access", async function () {
      const purchaseAmount = ethers.parseEther("50");
      
      await expect(humanOS.connect(company).purchaseVideoAccess("bottle_opening", 5, purchaseAmount))
        .to.emit(humanOS, "VideoPurchased")
        .withArgs("bottle_opening", company.address, 5);
    });

    it("Should only allow authorized requester to purchase", async function () {
      const purchaseAmount = ethers.parseEther("50");
      
      await expect(humanOS.connect(user2).purchaseVideoAccess("bottle_opening", 5, purchaseAmount))
        .to.be.revertedWith("Not authorized for this action type");
    });

    it("Should keep protocol fee", async function () {
      const purchaseAmount = ethers.parseEther("100");
      const initialContractBalance = await mockUSDC.balanceOf(await humanOS.getAddress());
      
      await humanOS.connect(company).purchaseVideoAccess("bottle_opening", 5, purchaseAmount);
      
      const finalContractBalance = await mockUSDC.balanceOf(await humanOS.getAddress());
      const protocolFee = purchaseAmount * 10n / 100n; // 10% fee
      
      expect(finalContractBalance - initialContractBalance).to.be.gte(protocolFee);
    });
  });

  describe("Emergency Functions", function () {
    it("Should allow owner to pause contract", async function () {
      await humanOS.connect(owner).pause();
      
      await expect(humanOS.connect(company).requestNewActionType("test", INITIAL_FUNDING))
        .to.be.revertedWithCustomError(humanOS, "EnforcedPause");
    });

    it("Should allow owner to unpause contract", async function () {
      await humanOS.connect(owner).pause();
      await humanOS.connect(owner).unpause();
      
      await expect(humanOS.connect(company).requestNewActionType("test", INITIAL_FUNDING))
        .to.not.be.reverted;
    });

    it("Should allow owner to withdraw protocol fees", async function () {
      // First create some protocol fees
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      await humanOS.connect(user1).submitVideo("bottle_opening", "QmXxx123");
      await time.increase(CHALLENGE_PERIOD + 1);
      await humanOS.connect(user1).unlockTokens(0);
      
      // Purchase to generate fees
      await humanOS.connect(company).purchaseVideoAccess("bottle_opening", 1, ethers.parseEther("100"));
      
      const initialOwnerBalance = await mockUSDC.balanceOf(owner.address);
      const contractBalance = await mockUSDC.balanceOf(await humanOS.getAddress());
      
      await humanOS.connect(owner).withdrawProtocolFees();
      
      const finalOwnerBalance = await mockUSDC.balanceOf(owner.address);
      expect(finalOwnerBalance - initialOwnerBalance).to.equal(contractBalance);
    });
  });

  describe("Token Price Query", function () {
    it("Should return token price from Uniswap", async function () {
      await humanOS.connect(company).requestNewActionType("bottle_opening", INITIAL_FUNDING);
      
      const price = await humanOS.getTokenPrice("bottle_opening");
      expect(price).to.be.gt(0);
    });

    it("Should return 0 for non-existent action type", async function () {
      const price = await humanOS.getTokenPrice("non_existent");
      expect(price).to.equal(0);
    });
  });
});