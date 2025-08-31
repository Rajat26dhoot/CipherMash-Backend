// const express = require('express');
// const { ethers } = require('ethers');
// const { body, validationResult } = require('express-validator');
// const { File } = require('../models');
// const { authenticate, requireFileOwnership } = require('../middleware/auth');

// const router = express.Router();

// // Blockchain configuration
// const provider = new ethers.JsonRpcProvider(
//   process.env.NODE_ENV === 'production' 
//     ? process.env.POLYGON_RPC_URL 
//     : process.env.POLYGON_TESTNET_RPC_URL
// );

// const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// // Smart contract ABI (simplified for file verification)
// const CONTRACT_ABI = [
//   "function storeFileHash(string memory fileId, string memory ipfsHash, address owner) external returns (uint256)",
//   "function verifyFile(string memory fileId) external view returns (string memory, address, uint256, bool)",
//   "function getFilesByOwner(address owner) external view returns (string[] memory)",
//   "event FileStored(string indexed fileId, string ipfsHash, address indexed owner, uint256 timestamp)"
// ];

// // @route   POST /api/blockchain/verify-file/:id
// // @desc    Verify file on blockchain
// // @access  Private
// router.post('/verify-file/:id', authenticate, requireFileOwnership, async (req, res) => {
//   try {
//     const file = req.file;

//     // Check if file is already verified
//     if (file.blockchain.verified) {
//       return res.status(400).json({
//         error: {
//           message: 'File is already verified on blockchain',
//           code: 'ALREADY_VERIFIED'
//         }
//       });
//     }

//     // Create contract instance
//     const contract = new ethers.Contract(
//       process.env.CONTRACT_ADDRESS,
//       CONTRACT_ABI,
//       wallet
//     );

//     try {
//       // Store file hash on blockchain
//       const tx = await contract.storeFileHash(
//         file._id.toString(),
//         file.ipfsHash,
//         req.user.walletAddress || wallet.address
//       );

//       // Wait for transaction confirmation
//       const receipt = await tx.wait();

//       // Update file record with blockchain data
//       file.blockchain = {
//         transactionHash: receipt.hash,
//         blockNumber: receipt.blockNumber,
//         contractAddress: process.env.CONTRACT_ADDRESS,
//         verified: true
//       };

//       await file.save();

//       res.json({
//         message: 'File verified on blockchain successfully',
//         data: {
//           file: {
//             id: file._id,
//             blockchain: file.blockchain
//           },
//           transaction: {
//             hash: receipt.hash,
//             blockNumber: receipt.blockNumber,
//             gasUsed: receipt.gasUsed.toString(),
//             effectiveGasPrice: receipt.effectiveGasPrice.toString()
//           }
//         }
//       });
//     } catch (contractError) {
//       console.error('Smart contract error:', contractError);
//       res.status(500).json({
//         error: {
//           message: 'Blockchain verification failed',
//           code: 'CONTRACT_ERROR',
//           details: contractError.message
//         }
//       });
//     }
//   } catch (error) {
//     console.error('Blockchain verification error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Blockchain verification failed',
//         code: 'VERIFICATION_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/blockchain/verify-file/:id
// // @desc    Check file verification status on blockchain
// // @access  Private
// router.get('/verify-file/:id', authenticate, requireFileOwnership, async (req, res) => {
//   try {
//     const file = req.file;

//     if (!file.blockchain.verified) {
//       return res.json({
//         message: 'File is not verified on blockchain',
//         data: {
//           verified: false,
//           file: {
//             id: file._id,
//             blockchain: file.blockchain
//           }
//         }
//       });
//     }

//     // Create contract instance
//     const contract = new ethers.Contract(
//       process.env.CONTRACT_ADDRESS,
//       CONTRACT_ABI,
//       provider
//     );

//     try {
//       // Verify file on blockchain
//       const [storedIpfsHash, owner, timestamp, exists] = await contract.verifyFile(
//         file._id.toString()
//       );

//       const isValid = exists && 
//         storedIpfsHash === file.ipfsHash && 
//         file.blockchain.verified;

//       res.json({
//         message: 'File verification status retrieved successfully',
//         data: {
//           verified: isValid,
//           file: {
//             id: file._id,
//             blockchain: file.blockchain
//           },
//           onChainData: {
//             ipfsHash: storedIpfsHash,
//             owner: owner,
//             timestamp: timestamp.toString(),
//             exists: exists
//           },
//           integrity: {
//             hashMatch: storedIpfsHash === file.ipfsHash,
//             recordExists: exists
//           }
//         }
//       });
//     } catch (contractError) {
//       console.error('Contract verification error:', contractError);
//       res.status(500).json({
//         error: {
//           message: 'Failed to verify file on blockchain',
//           code: 'CONTRACT_VERIFICATION_ERROR'
//         }
//       });
//     }
//   } catch (error) {
//     console.error('Verification check error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to check verification status',
//         code: 'VERIFICATION_CHECK_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/blockchain/wallet-info
// // @desc    Get wallet information
// // @access  Private
// router.get('/wallet-info', authenticate, async (req, res) => {
//   try {
//     const walletAddress = req.user.walletAddress || wallet.address;
    
//     // Get wallet balance
//     const balance = await provider.getBalance(walletAddress);
//     const balanceInMatic = ethers.formatEther(balance);

//     // Get network info
//     const network = await provider.getNetwork();

//     res.json({
//       message: 'Wallet information retrieved successfully',
//       data: {
//         wallet: {
//           address: walletAddress,
//           balance: balanceInMatic,
//           balanceWei: balance.toString()
//         },
//         network: {
//           name: network.name,
//           chainId: network.chainId.toString()
//         },
//         contract: {
//           address: process.env.CONTRACT_ADDRESS
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Wallet info error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to retrieve wallet information',
//         code: 'WALLET_INFO_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/blockchain/user-files
// // @desc    Get user's verified files from blockchain
// // @access  Private
// router.get('/user-files', authenticate, async (req, res) => {
//   try {
//     const walletAddress = req.user.walletAddress || wallet.address;

//     // Create contract instance
//     const contract = new ethers.Contract(
//       process.env.CONTRACT_ADDRESS,
//       CONTRACT_ABI,
//       provider
//     );

//     try {
//       // Get files from blockchain
//       const fileIds = await contract.getFilesByOwner(walletAddress);

//       // Get file details from database
//       const files = await File.find({
//         _id: { $in: fileIds },
//         owner: req.user._id,
//         'blockchain.verified': true
//       }).select('filename originalName ipfsHash blockchain createdAt');

//       res.json({
//         message: 'Blockchain verified files retrieved successfully',
//         data: {
//           files,
//           count: files.length
//         }
//       });
//     } catch (contractError) {
//       console.error('Contract files fetch error:', contractError);
//       res.status(500).json({
//         error: {
//           message: 'Failed to fetch files from blockchain',
//           code: 'CONTRACT_FILES_ERROR'
//         }
//       });
//     }
//   } catch (error) {
//     console.error('User files fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch user files from blockchain',
//         code: 'USER_FILES_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/blockchain/transaction/:hash
// // @desc    Get transaction details
// // @access  Private
// router.get('/transaction/:hash', authenticate, async (req, res) => {
//   try {
//     const { hash } = req.params;

//     // Validate transaction hash format
//     if (!ethers.isHexString(hash, 32)) {
//       return res.status(400).json({
//         error: {
//           message: 'Invalid transaction hash format',
//           code: 'INVALID_HASH'
//         }
//       });
//     }

//     // Get transaction details
//     const transaction = await provider.getTransaction(hash);
//     const receipt = await provider.getTransactionReceipt(hash);

//     if (!transaction) {
//       return res.status(404).json({
//         error: {
//           message: 'Transaction not found',
//           code: 'TRANSACTION_NOT_FOUND'
//         }
//       });
//     }

//     res.json({
//       message: 'Transaction details retrieved successfully',
//       data: {
//         transaction: {
//           hash: transaction.hash,
//           blockNumber: transaction.blockNumber,
//           from: transaction.from,
//           to: transaction.to,
//           value: ethers.formatEther(transaction.value),
//           gasLimit: transaction.gasLimit.toString(),
//           gasPrice: transaction.gasPrice?.toString(),
//           nonce: transaction.nonce
//         },
//         receipt: receipt ? {
//           status: receipt.status,
//           gasUsed: receipt.gasUsed.toString(),
//           effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
//           blockHash: receipt.blockHash,
//           confirmations: await transaction.confirmations()
//         } : null
//       }
//     });
//   } catch (error) {
//     console.error('Transaction details error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to retrieve transaction details',
//         code: 'TRANSACTION_ERROR'
//       }
//     });
//   }
// });

// // @route   POST /api/blockchain/estimate-gas
// // @desc    Estimate gas for file verification
// // @access  Private
// router.post('/estimate-gas', authenticate, [
//   body('fileId')
//     .notEmpty()
//     .withMessage('File ID is required'),
//   body('ipfsHash')
//     .notEmpty()
//     .withMessage('IPFS hash is required')
// ], async (req, res) => {
//   try {
//     const errors = validationResult(req);
//     if (!errors.isEmpty()) {
//       return res.status(400).json({
//         error: {
//           message: 'Validation failed',
//           details: errors.array()
//         }
//       });
//     }

//     const { fileId, ipfsHash } = req.body;
//     const walletAddress = req.user.walletAddress || wallet.address;

//     // Create contract instance
//     const contract = new ethers.Contract(
//       process.env.CONTRACT_ADDRESS,
//       CONTRACT_ABI,
//       wallet
//     );

//     try {
//       // Estimate gas for the transaction
//       const gasEstimate = await contract.storeFileHash.estimateGas(
//         fileId,
//         ipfsHash,
//         walletAddress
//       );

//       // Get current gas price
//       const gasPrice = await provider.getFeeData();

//       const estimatedCost = gasEstimate * gasPrice.gasPrice;
//       const estimatedCostInMatic = ethers.formatEther(estimatedCost);

//       res.json({
//         message: 'Gas estimation completed successfully',
//         data: {
//           gasEstimate: gasEstimate.toString(),
//           gasPrice: gasPrice.gasPrice.toString(),
//           estimatedCost: estimatedCost.toString(),
//           estimatedCostInMatic,
//           feeData: {
//             maxFeePerGas: gasPrice.maxFeePerGas?.toString(),
//             maxPriorityFeePerGas: gasPrice.maxPriorityFeePerGas?.toString()
//           }
//         }
//       });
//     } catch (contractError) {
//       console.error('Gas estimation error:', contractError);
//       res.status(500).json({
//         error: {
//           message: 'Gas estimation failed',
//           code: 'GAS_ESTIMATION_ERROR'
//         }
//       });
//     }
//   } catch (error) {
//     console.error('Gas estimation error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to estimate gas',
//         code: 'ESTIMATION_ERROR'
//       }
//     });
//   }
// });

// module.exports = router;