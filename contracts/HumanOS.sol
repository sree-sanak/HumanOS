// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./ActionToken.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IUniswapV2Factory {
    function createPair(address tokenA, address tokenB) external returns (address pair);
}

interface IUniswapV2Router02 {
    function addLiquidity(
        address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired,
        uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline
    ) external returns (uint256 amountA, uint256 amountB, uint256 liquidity);

    function swapExactETHForTokens(uint min, address[] calldata path, address to, uint deadline)
        external payable returns (uint[] memory amounts);

    function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline)
        external returns (uint[] memory amounts);
}

interface IUniswapV2Pair {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast);
}

contract HumanOS is ReentrancyGuard, Pausable, Ownable {
    using SafeERC20 for IERC20;

    address public immutable USDC;

    IUniswapV2Factory public immutable uniswapFactory;
    IUniswapV2Router02 public immutable uniswapRouter;

    // Action type -> ActionToken contract
    mapping(string => address) public actionTokens;
    // Action type -> Uniswap pair
    mapping(string => address) public liquidityPools;
    // Action type -> Company that requested it
    mapping(string => address) public actionRequesters;
    // Submission tracking
    mapping(uint256 => Submission) public submissions;
    uint256 public nextSubmissionId;

    struct Submission {
        address submitter;        // 20 bytes
        address challenger;       // 20 bytes + 12 bytes padding = 32 bytes slot
        uint256 stakeAmount;      // 32 bytes slot
        uint256 challengeDeadline; // 32 bytes slot
        uint256 challengerStake;  // 32 bytes slot
        string actionType;        // dynamic
        string videoHash;         // dynamic
        bool challenged;          // 1 byte
        bool resolved;            // 1 byte
        bool tokenMinted;         // 1 byte + 29 bytes padding = 32 bytes slot
    }

    uint256 public constant SUBMITTER_STAKE = 10e18; // 10 USDC
    uint256 public constant CHALLENGER_STAKE = 15e18; // 15 USDC
    uint256 public constant CHALLENGE_PERIOD = 24 hours;
    uint256 public constant PROTOCOL_FEE_PERCENT = 10; // 10% stays in pool

    event ActionTypeRequested(string actionType, address requester, uint256 fee);
    event VideoSubmitted(uint256 submissionId, address submitter, string actionType);
    event VideoChallenged(uint256 submissionId, address challenger);
    event TokenMinted(uint256 submissionId, address recipient);
    event VideoPurchased(string actionType, address buyer, uint256 amount);

    constructor(address _uniswapFactory, address _uniswapRouter, address _usdc) Ownable(msg.sender) {
        uniswapFactory = IUniswapV2Factory(_uniswapFactory);
        uniswapRouter = IUniswapV2Router02(_uniswapRouter);
        USDC = _usdc;
    }

    // Tesla requests new action type and funds the pool
    function requestNewActionType(string memory actionType, uint256 usdcAmount) external whenNotPaused {
        require(usdcAmount >= 100e18, "Min 100 USDC");
        require(actionTokens[actionType] == address(0), "Action exists");

        // Deploy new ActionToken
        ActionToken newToken = new ActionToken(actionType, address(this));
        actionTokens[actionType] = address(newToken);
        actionRequesters[actionType] = msg.sender;

        // Create Uniswap pair
        address pair = uniswapFactory.createPair(address(newToken), USDC);
        liquidityPools[actionType] = pair;
        
        // Set liquidity pool address in ActionToken for transfer restrictions
        newToken.setLiquidityPool(pair);

        // Mint initial 100 tokens to this contract
        newToken.mint(address(this), 100e18);

        // Add initial liquidity: 100 tokens + usdcAmount USDC
        IERC20(address(newToken)).approve(address(uniswapRouter), 100e18);
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), usdcAmount);
        IERC20(USDC).approve(address(uniswapRouter), usdcAmount);

        uniswapRouter.addLiquidity(
            address(newToken), USDC,
            100e18, usdcAmount,
            0, 0,
            address(this), // HumanOS owns the LP tokens
            block.timestamp + 1 hours
        );

        emit ActionTypeRequested(actionType, msg.sender, usdcAmount);
    }

    // Users submit videos and stake USDC
    function submitVideo(string memory actionType, string memory videoHash) external whenNotPaused {
        require(actionTokens[actionType] != address(0), "No action");

        // Transfer USDC stake from user
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), SUBMITTER_STAKE);

        uint256 submissionId = nextSubmissionId++;
        submissions[submissionId] = Submission({
            submitter: msg.sender,
            actionType: actionType,
            videoHash: videoHash,
            stakeAmount: SUBMITTER_STAKE,
            challengeDeadline: block.timestamp + CHALLENGE_PERIOD,
            challenged: false,
            challenger: address(0),
            challengerStake: 0,
            resolved: false,
            tokenMinted: true // Mark as minted since we mint immediately
        });

        // Mint token immediately but with transfer restrictions
        ActionToken(actionTokens[actionType]).mintLocked(msg.sender, 1e18, submissionId);

        emit VideoSubmitted(submissionId, msg.sender, actionType);
        emit TokenMinted(submissionId, msg.sender);
    }

    // Challenge a video submission
    function challengeSubmission(uint256 submissionId) external whenNotPaused {
        Submission storage submission = submissions[submissionId];
        require(!submission.challenged, "Already challenged");
        require(block.timestamp < submission.challengeDeadline, "Too late");

        // Transfer USDC stake from challenger
        IERC20(USDC).safeTransferFrom(msg.sender, address(this), CHALLENGER_STAKE);

        submission.challenged = true;
        submission.challenger = msg.sender;
        submission.challengerStake = CHALLENGER_STAKE;

        emit VideoChallenged(submissionId, msg.sender);
    }

    // Unlock tokens after 24hrs with no challenges (tokens already minted)
    function unlockTokens(uint256 submissionId) external nonReentrant {
        Submission storage submission = submissions[submissionId];
        require(submission.submitter == msg.sender, "Not your submission");
        require(!submission.challenged, "Submission was challenged");
        require(block.timestamp >= submission.challengeDeadline, "Challenge period not ended");
        require(submission.tokenMinted, "Token not minted");

        // Unlock the tokens so they can be transferred freely
        ActionToken(actionTokens[submission.actionType]).unlockTokens(msg.sender, submissionId);

        // Return stake
        IERC20(USDC).safeTransfer(msg.sender, submission.stakeAmount);
    }

    // Resolve challenge (manual for MVP)
    function resolveChallenge(uint256 submissionId, bool submitterWasRight) external onlyOwner {
        Submission storage submission = submissions[submissionId];
        require(submission.challenged, "Not challenged");
        require(!submission.resolved, "Already resolved");

        submission.resolved = true;

        if (submitterWasRight) {
            // Submitter wins: gets stake back + 10 USDC from challenger + tokens unlocked
            ActionToken(actionTokens[submission.actionType]).unlockTokens(submission.submitter, submissionId);
            IERC20(USDC).safeTransfer(submission.submitter, submission.stakeAmount + 10e18);
        } else {
            // Challenger wins: burn submitter's locked tokens + challenger gets stake back + 5 USDC from submitter
            ActionToken(actionTokens[submission.actionType]).burnLockedTokens(submission.submitter, submissionId);
            IERC20(USDC).safeTransfer(submission.challenger, submission.challengerStake + 5e18);
            submission.tokenMinted = false; // Mark as not minted since tokens were burned
        }

        // Protocol keeps remaining 5e18 USDC as fee
    }

    // Companies buy video access by purchasing tokens
    function purchaseVideoAccess(string memory actionType, uint256 numVideos, uint256 usdcAmount) external whenNotPaused {
        require(usdcAmount > 0, "Must send USDC");

        address token = actionTokens[actionType];
        require(token != address(0), "Action type doesn't exist");
        require(actionRequesters[actionType] == msg.sender, "Not authorized for this action type");

        // pair address not needed for swaps

        // Split payment: 90% for token purchase, 10% stays in pool as protocol fee
        uint256 purchaseAmount = (usdcAmount * 90) / 100;
        // protocolFee automatically stays in this contract

        // Swap USDC for tokens (burns tokens, gives video access)
        address[] memory path = new address[](2);
        path[0] = USDC;
        path[1] = token;

        IERC20(USDC).safeTransferFrom(msg.sender, address(this), usdcAmount);
        IERC20(USDC).approve(address(uniswapRouter), purchaseAmount);

        uniswapRouter.swapExactTokensForTokens(
            purchaseAmount, 0, path, address(this), block.timestamp + 1 hours
        );

        // Burn the tokens we received (represents video access granted)
        uint256 tokenBalance = IERC20(token).balanceOf(address(this));
        ActionToken(token).burnFromContract(tokenBalance);

        // The protocolFee automatically stays in this contract (our revenue!)

        emit VideoPurchased(actionType, msg.sender, numVideos);
    }

    // HumanOS can withdraw accumulated protocol fees
    function withdrawProtocolFees() external onlyOwner {
        uint256 balance = IERC20(USDC).balanceOf(address(this));
        IERC20(USDC).safeTransfer(owner(), balance);
    }

    // Emergency pause/unpause functions
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // Get current token price from Uniswap
    function getTokenPrice(string memory actionType) external view returns (uint256) {
        address pair = liquidityPools[actionType];
        if (pair == address(0)) return 0;

        IUniswapV2Pair uniPair = IUniswapV2Pair(pair);
        (uint112 reserve0, uint112 reserve1,) = uniPair.getReserves();

        address token0 = uniPair.token0();
        if (token0 == USDC) {
            return (uint256(reserve0) * 1e18) / uint256(reserve1); // USDC per token
        } else {
            return (uint256(reserve1) * 1e18) / uint256(reserve0); // USDC per token
        }
    }
}
