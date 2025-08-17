// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./uma_mocks/MockOptimisticOracle.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IHumanOSCallback {
    function umaResolutionCallback(uint256 submissionId, bool isValid) external;
}

contract UMAVideoVerifier is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    MockOptimisticOracle public immutable optimisticOracle;
    IERC20 public immutable bondCurrency;
    IHumanOSCallback public humanOS;
    
    uint256 public bondAmount = 50e18; // 50 USDC bond for video assertions
    
    struct VideoAssertion {
        uint256 submissionId;
        bytes32 assertionId;
        string videoHash;
        string actionType;
        address asserter;
        bool resolved;
        bool isValid;
        uint256 timestamp;
    }
    
    mapping(uint256 => VideoAssertion) public videoAssertions;
    mapping(bytes32 => uint256) public assertionToSubmission;
    
    event VideoAssertionMade(
        uint256 indexed submissionId,
        bytes32 indexed assertionId,
        string videoHash,
        string actionType
    );
    
    event VideoAssertionResolved(
        uint256 indexed submissionId,
        bytes32 indexed assertionId,
        bool isValid
    );

    constructor(
        address _optimisticOracle,
        address _bondCurrency,
        address _humanOS
    ) Ownable(msg.sender) {
        optimisticOracle = MockOptimisticOracle(_optimisticOracle);
        bondCurrency = IERC20(_bondCurrency);
        humanOS = IHumanOSCallback(_humanOS);
    }

    function assertVideoValidity(
        uint256 submissionId,
        string memory videoHash,
        string memory actionType,
        address asserter
    ) external nonReentrant returns (bytes32 assertionId) {
        require(msg.sender == address(humanOS), "Only HumanOS can assert");
        require(videoAssertions[submissionId].asserter == address(0), "Already asserted");
        
        // Create claim: "Video [hash] correctly demonstrates action [type]"
        bytes32 claim = keccak256(
            abi.encodePacked(
                "Video ", videoHash, " correctly demonstrates action ", actionType
            )
        );
        
        // Transfer bond from asserter to this contract, then to oracle
        bondCurrency.safeTransferFrom(asserter, address(this), bondAmount);
        bondCurrency.approve(address(optimisticOracle), bondAmount);
        
        // Make assertion to UMA oracle
        assertionId = optimisticOracle.assertTruth(
            claim,
            asserter,
            address(this), // This contract will receive callback
            bondCurrency,
            bondAmount
        );
        
        // Store assertion info
        videoAssertions[submissionId] = VideoAssertion({
            submissionId: submissionId,
            assertionId: assertionId,
            videoHash: videoHash,
            actionType: actionType,
            asserter: asserter,
            resolved: false,
            isValid: false,
            timestamp: block.timestamp
        });
        
        assertionToSubmission[assertionId] = submissionId;
        
        emit VideoAssertionMade(submissionId, assertionId, videoHash, actionType);
        
        return assertionId;
    }
    
    function disputeVideoAssertion(uint256 submissionId, address disputer) external {
        VideoAssertion storage assertion = videoAssertions[submissionId];
        require(assertion.asserter != address(0), "Assertion does not exist");
        require(!assertion.resolved, "Already resolved");
        
        // Transfer dispute bond from disputer
        bondCurrency.safeTransferFrom(disputer, address(this), bondAmount);
        bondCurrency.approve(address(optimisticOracle), bondAmount);
        
        // Dispute the assertion
        optimisticOracle.disputeAssertion(assertion.assertionId, disputer);
    }
    
    function settleAssertion(uint256 submissionId) external {
        VideoAssertion storage assertion = videoAssertions[submissionId];
        require(assertion.asserter != address(0), "Assertion does not exist");
        require(!assertion.resolved, "Already resolved");
        
        // Settle the assertion in UMA oracle
        optimisticOracle.settleAssertion(assertion.assertionId);
    }
    
    // Callback from UMA oracle when assertion is resolved
    function assertionResolvedCallback(bytes32 assertionId, bool assertedTruthfulness) external {
        require(msg.sender == address(optimisticOracle), "Only oracle can callback");
        
        uint256 submissionId = assertionToSubmission[assertionId];
        VideoAssertion storage assertion = videoAssertions[submissionId];
        
        require(!assertion.resolved, "Already resolved");
        
        assertion.resolved = true;
        assertion.isValid = assertedTruthfulness;
        
        // Notify HumanOS of the resolution
        humanOS.umaResolutionCallback(submissionId, assertedTruthfulness);
        
        emit VideoAssertionResolved(submissionId, assertionId, assertedTruthfulness);
    }
    
    function getVideoAssertion(uint256 submissionId) external view returns (VideoAssertion memory) {
        return videoAssertions[submissionId];
    }
    
    function setBondAmount(uint256 _bondAmount) external onlyOwner {
        bondAmount = _bondAmount;
    }
    
    function setHumanOS(address _humanOS) external onlyOwner {
        humanOS = IHumanOSCallback(_humanOS);
    }
}