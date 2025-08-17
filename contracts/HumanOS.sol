// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./ActionToken.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./uniswap_contracts/interfaces/IUniswapV2Factory.sol";
import "./uniswap_contracts/interfaces/IUniswapV2Router02.sol";
import "./uniswap_contracts/interfaces/IUniswapV2Pair.sol";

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
    // Array to track all action types for enumeration
    string[] public allActionTypes;
    // Mapping to check if action type already exists in array
    mapping(string => bool) private actionTypeExists;
    // Submission tracking
    mapping(uint256 => Submission) public submissions;
    uint256 public nextSubmissionId;

    struct Submission {
        address submitter;
        uint256 stakeAmount;
        uint256 submissionTime;
        string actionType;
        string videoHash;
        bool approved;
        bool processed;
    }

    uint256 public constant SUBMITTER_STAKE = 10e18; // 10 USDC
    uint256 public constant APPROVAL_PERIOD = 24 hours;
    uint256 public constant PROTOCOL_FEE_PERCENT = 10; // 10% stays in pool

    event ActionTypeRequested(string actionType, address requester, uint256 fee);
    event VideoSubmitted(uint256 submissionId, address submitter, string actionType);
    event VideoApproved(uint256 submissionId, address submitter);
    event VideoDenied(uint256 submissionId, address submitter);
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
        
        // Add to action types array if not already present
        if (!actionTypeExists[actionType]) {
            allActionTypes.push(actionType);
            actionTypeExists[actionType] = true;
        }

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
            submissionTime: block.timestamp,
            approved: false,
            processed: false
        });

        emit VideoSubmitted(submissionId, msg.sender, actionType);
    }

    // Admin approves a video submission
    function approveSubmission(uint256 submissionId) external onlyOwner {
        Submission storage submission = submissions[submissionId];
        require(!submission.processed, "Already processed");

        submission.approved = true;
        submission.processed = true;

        // Mint 1 action token to submitter
        ActionToken(actionTokens[submission.actionType]).mint(submission.submitter, 1e18);

        // Return stake to submitter
        IERC20(USDC).safeTransfer(submission.submitter, submission.stakeAmount);

        emit VideoApproved(submissionId, submission.submitter);
        emit TokenMinted(submissionId, submission.submitter);
    }

    // Admin denies a video submission
    function denySubmission(uint256 submissionId) external onlyOwner {
        Submission storage submission = submissions[submissionId];
        require(!submission.processed, "Already processed");

        submission.approved = false;
        submission.processed = true;

        // Submitter loses stake (stays in contract as protocol fee)

        emit VideoDenied(submissionId, submission.submitter);
    }

    // Auto-approve after 24 hours if no admin action
    function claimApproval(uint256 submissionId) external nonReentrant {
        Submission storage submission = submissions[submissionId];
        require(submission.submitter == msg.sender, "Not your submission");
        require(!submission.processed, "Already processed");
        require(block.timestamp >= submission.submissionTime + APPROVAL_PERIOD, "Approval period not ended");

        submission.approved = true;
        submission.processed = true;

        // Mint 1 action token to submitter
        ActionToken(actionTokens[submission.actionType]).mint(submission.submitter, 1e18);

        // Return stake to submitter
        IERC20(USDC).safeTransfer(submission.submitter, submission.stakeAmount);

        emit VideoApproved(submissionId, submission.submitter);
        emit TokenMinted(submissionId, submission.submitter);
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

    // Get all action types
    function getAllActionTypes() external view returns (string[] memory) {
        return allActionTypes;
    }

    // Get total number of action types
    function getActionTypeCount() external view returns (uint256) {
        return allActionTypes.length;
    }

    // Get action type by index
    function getActionTypeByIndex(uint256 index) external view returns (string memory) {
        require(index < allActionTypes.length, "Index out of bounds");
        return allActionTypes[index];
    }
}
