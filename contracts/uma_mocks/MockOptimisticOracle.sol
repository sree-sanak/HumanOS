// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IOptimisticOracleCallback {
    function assertionResolvedCallback(bytes32 assertionId, bool assertedTruthfulness) external;
}

contract MockOptimisticOracle is ReentrancyGuard {
    using SafeERC20 for IERC20;

    struct Assertion {
        address asserter;
        address callbackRecipient;
        bytes32 claim;
        uint256 expirationTime;
        bool disputed;
        bool resolved;
        bool assertedTruthfulness;
        address disputer;
        uint256 bond;
        IERC20 currency;
    }

    mapping(bytes32 => Assertion) public assertions;
    
    uint256 public constant ASSERTION_LIVENESS = 2 hours; // Reduced for hackathon testing
    uint256 public constant DISPUTE_LIVENESS = 1 hours; // Reduced for hackathon testing
    uint256 public defaultBond = 100e18; // 100 USDC default bond

    event AssertionMade(
        bytes32 indexed assertionId,
        address indexed asserter,
        bytes32 claim,
        uint256 expirationTime
    );
    
    event AssertionDisputed(
        bytes32 indexed assertionId,
        address indexed disputer
    );
    
    event AssertionResolved(
        bytes32 indexed assertionId,
        bool assertedTruthfulness
    );

    function assertTruth(
        bytes32 claim,
        address asserter,
        address callbackRecipient,
        IERC20 currency,
        uint256 bond
    ) external returns (bytes32 assertionId) {
        assertionId = keccak256(abi.encodePacked(claim, asserter, block.timestamp, block.number));
        
        require(assertions[assertionId].asserter == address(0), "Assertion already exists");
        
        // Transfer bond from asserter
        currency.safeTransferFrom(asserter, address(this), bond);
        
        assertions[assertionId] = Assertion({
            asserter: asserter,
            callbackRecipient: callbackRecipient,
            claim: claim,
            expirationTime: block.timestamp + ASSERTION_LIVENESS,
            disputed: false,
            resolved: false,
            assertedTruthfulness: false,
            disputer: address(0),
            bond: bond,
            currency: currency
        });
        
        emit AssertionMade(assertionId, asserter, claim, block.timestamp + ASSERTION_LIVENESS);
        
        return assertionId;
    }
    
    function disputeAssertion(bytes32 assertionId, address disputer) external {
        Assertion storage assertion = assertions[assertionId];
        require(assertion.asserter != address(0), "Assertion does not exist");
        require(!assertion.disputed, "Already disputed");
        require(!assertion.resolved, "Already resolved");
        require(block.timestamp < assertion.expirationTime, "Assertion expired");
        
        // Transfer dispute bond
        assertion.currency.safeTransferFrom(disputer, address(this), assertion.bond);
        
        assertion.disputed = true;
        assertion.disputer = disputer;
        assertion.expirationTime = block.timestamp + DISPUTE_LIVENESS;
        
        emit AssertionDisputed(assertionId, disputer);
    }
    
    function settleAssertion(bytes32 assertionId) external nonReentrant {
        Assertion storage assertion = assertions[assertionId];
        require(assertion.asserter != address(0), "Assertion does not exist");
        require(!assertion.resolved, "Already resolved");
        require(block.timestamp >= assertion.expirationTime, "Not expired yet");
        
        assertion.resolved = true;
        
        if (!assertion.disputed) {
            // No dispute: assertion is true, return bond to asserter
            assertion.assertedTruthfulness = true;
            assertion.currency.safeTransfer(assertion.asserter, assertion.bond);
        } else {
            // For hackathon demo, we'll use a simple rule:
            // If disputed within first 30 minutes, disputer wins
            // Otherwise, asserter wins (simulating community sentiment)
            if (block.timestamp - (assertion.expirationTime - ASSERTION_LIVENESS) <= 30 minutes) {
                // Disputer wins
                assertion.assertedTruthfulness = false;
                assertion.currency.safeTransfer(assertion.disputer, assertion.bond * 2);
            } else {
                // Asserter wins  
                assertion.assertedTruthfulness = true;
                assertion.currency.safeTransfer(assertion.asserter, assertion.bond * 2);
            }
        }
        
        // Callback to the requesting contract
        if (assertion.callbackRecipient != address(0)) {
            try IOptimisticOracleCallback(assertion.callbackRecipient)
                .assertionResolvedCallback(assertionId, assertion.assertedTruthfulness) {
            } catch {
                // Callback failed, but continue
            }
        }
        
        emit AssertionResolved(assertionId, assertion.assertedTruthfulness);
    }
    
    function getAssertion(bytes32 assertionId) external view returns (Assertion memory) {
        return assertions[assertionId];
    }
    
    function setDefaultBond(uint256 _defaultBond) external {
        defaultBond = _defaultBond;
    }
}