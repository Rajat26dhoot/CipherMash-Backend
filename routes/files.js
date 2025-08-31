// const express = require('express');
// const multer = require('multer');
// const { create } = require('ipfs-http-client');
// const { body, query, validationResult } = require('express-validator');
// const { v4: uuidv4 } = require('uuid');
// const crypto = require('crypto');

// const { File, User } = require('../models');
// const { authenticate, requireFileOwnership, optionalAuth } = require('../middleware/auth');

// const router = express.Router();

// // IPFS client configuration
// const ipfs = create({
//   host: process.env.IPFS_HOST || 'localhost',
//   port: process.env.IPFS_PORT || 5001,
//   protocol: process.env.IPFS_PROTOCOL || 'http'
// });

// // Multer configuration for file uploads
// const storage = multer.memoryStorage();
// const upload = multer({
//   storage,
//   limits: {
//     fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB
//   },
//   fileFilter: (req, file, cb) => {
//     const allowedTypes = process.env.ALLOWED_FILE_TYPES?.split(',') || [
//       'image/jpeg', 'image/png', 'image/gif', 
//       'application/pdf', 'text/plain', 'application/json'
//     ];
    
//     if (allowedTypes.includes(file.mimetype)) {
//       cb(null, true);
//     } else {
//       cb(new Error('File type not allowed'), false);
//     }
//   }
// });

// // @route   POST /api/files/upload
// // @desc    Upload file to IPFS and save metadata
// // @access  Private
// router.post('/upload', authenticate, upload.single('file'), [
//   body('description')
//     .optional()
//     .trim()
//     .isLength({ max: 500 })
//     .withMessage('Description cannot exceed 500 characters'),
//   body('tags')
//     .optional()
//     .isArray()
//     .withMessage('Tags must be an array'),
//   body('isPublic')
//     .optional()
//     .isBoolean()
//     .withMessage('isPublic must be a boolean')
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

//     if (!req.file) {
//       return res.status(400).json({
//         error: {
//           message: 'No file uploaded',
//           code: 'NO_FILE'
//         }
//       });
//     }

//     // Check storage limit
//     const user = await User.findById(req.user._id);
//     if (user.storageUsed + req.file.size > user.storageLimit) {
//       return res.status(400).json({
//         error: {
//           message: 'Storage limit exceeded',
//           code: 'STORAGE_LIMIT_EXCEEDED'
//         }
//       });
//     }

//     // Upload to IPFS
//     const fileBuffer = req.file.buffer;
//     const ipfsResult = await ipfs.add(fileBuffer);
//     const ipfsHash = ipfsResult.cid.toString();

//     // Generate unique filename
//     const fileExtension = req.file.originalname.split('.').pop();
//     const uniqueFilename = `${uuidv4()}.${fileExtension}`;

//     // Create file record
//     const file = new File({
//       filename: uniqueFilename,
//       originalName: req.file.originalname,
//       mimeType: req.file.mimetype,
//       size: req.file.size,
//       ipfsHash,
//       owner: req.user._id,
//       description: req.body.description || '',
//       tags: req.body.tags || [],
//       isPublic: req.body.isPublic || false,
//       metadata: extractMetadata(req.file)
//     });

//     await file.save();

//     // Update user storage usage
//     user.storageUsed += req.file.size;
//     await user.save();

//     res.status(201).json({
//       message: 'File uploaded successfully',
//       data: {
//         file: {
//           id: file._id,
//           filename: file.filename,
//           originalName: file.originalName,
//           mimeType: file.mimeType,
//           size: file.size,
//           ipfsHash: file.ipfsHash,
//           description: file.description,
//           tags: file.tags,
//           isPublic: file.isPublic,
//           createdAt: file.createdAt
//         }
//       }
//     });
//   } catch (error) {
//     console.error('File upload error:', error);
//     res.status(500).json({
//       error: {
//         message: 'File upload failed',
//         code: 'UPLOAD_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/files
// // @desc    Get user's files with pagination and filtering
// // @access  Private
// router.get('/', authenticate, [
//   query('page')
//     .optional()
//     .isInt({ min: 1 })
//     .withMessage('Page must be a positive integer'),
//   query('limit')
//     .optional()
//     .isInt({ min: 1, max: 100 })
//     .withMessage('Limit must be between 1 and 100'),
//   query('search')
//     .optional()
//     .trim()
//     .isLength({ max: 100 })
//     .withMessage('Search query too long'),
//   query('tags')
//     .optional()
//     .trim()
//     .withMessage('Tags must be a string'),
//   query('mimeType')
//     .optional()
//     .trim()
//     .withMessage('MIME type must be a string')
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

//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 20;
//     const skip = (page - 1) * limit;

//     // Build query
//     const query = { owner: req.user._id };

//     if (req.query.search) {
//       query.$or = [
//         { originalName: { $regex: req.query.search, $options: 'i' } },
//         { description: { $regex: req.query.search, $options: 'i' } }
//       ];
//     }

//     if (req.query.tags) {
//       const tags = req.query.tags.split(',').map(tag => tag.trim());
//       query.tags = { $in: tags };
//     }

//     if (req.query.mimeType) {
//       query.mimeType = { $regex: req.query.mimeType, $options: 'i' };
//     }

//     // Get files with pagination
//     const files = await File.find(query)
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limit)
//       .select('-__v');

//     const total = await File.countDocuments(query);
//     const totalPages = Math.ceil(total / limit);

//     res.json({
//       message: 'Files retrieved successfully',
//       data: {
//         files,
//         pagination: {
//           currentPage: page,
//           totalPages,
//           totalFiles: total,
//           hasNext: page < totalPages,
//           hasPrev: page > 1
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Files fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch files',
//         code: 'FILES_FETCH_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/files/:id
// // @desc    Get file details by ID
// // @access  Private
// router.get('/:id', authenticate, requireFileOwnership, async (req, res) => {
//   try {
//     // Update last accessed
//     req.file.lastAccessed = new Date();
//     await req.file.save();

//     res.json({
//       message: 'File details retrieved successfully',
//       data: {
//         file: req.file
//       }
//     });
//   } catch (error) {
//     console.error('File details fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch file details',
//         code: 'FILE_DETAILS_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/files/:id/download
// // @desc    Download file from IPFS
// // @access  Private
// router.get('/:id/download', authenticate, requireFileOwnership, async (req, res) => {
//   try {
//     const file = req.file;
    
//     // Get file from IPFS
//     const stream = ipfs.cat(file.ipfsHash);
//     const chunks = [];
    
//     for await (const chunk of stream) {
//       chunks.push(chunk);
//     }
    
//     const fileBuffer = Buffer.concat(chunks);

//     // Update download count and last accessed
//     file.downloadCount += 1;
//     file.lastAccessed = new Date();
//     await file.save();

//     // Set headers
//     res.setHeader('Content-Type', file.mimeType);
//     res.setHeader('Content-Disposition', `attachment; filename="${file.originalName}"`);
//     res.setHeader('Content-Length', file.size);

//     res.send(fileBuffer);
//   } catch (error) {
//     console.error('File download error:', error);
//     res.status(500).json({
//       error: {
//         message: 'File download failed',
//         code: 'DOWNLOAD_ERROR'
//       }
//     });
//   }
// });

// // @route   PUT /api/files/:id
// // @desc    Update file metadata
// // @access  Private
// router.put('/:id', authenticate, requireFileOwnership, [
//   body('description')
//     .optional()
//     .trim()
//     .isLength({ max: 500 })
//     .withMessage('Description cannot exceed 500 characters'),
//   body('tags')
//     .optional()
//     .isArray()
//     .withMessage('Tags must be an array'),
//   body('isPublic')
//     .optional()
//     .isBoolean()
//     .withMessage('isPublic must be a boolean')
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

//     const { description, tags, isPublic } = req.body;
//     const file = req.file;

//     // Update fields
//     if (description !== undefined) file.description = description;
//     if (tags !== undefined) file.tags = tags;
//     if (isPublic !== undefined) file.isPublic = isPublic;

//     await file.save();

//     res.json({
//       message: 'File updated successfully',
//       data: { file }
//     });
//   } catch (error) {
//     console.error('File update error:', error);
//     res.status(500).json({
//       error: {
//         message: 'File update failed',
//         code: 'UPDATE_ERROR'
//       }
//     });
//   }
// });

// // @route   DELETE /api/files/:id
// // @desc    Delete file
// // @access  Private
// router.delete('/:id', authenticate, requireFileOwnership, async (req, res) => {
//   try {
//     const file = req.file;
    
//     // Update user storage usage
//     const user = await User.findById(req.user._id);
//     user.storageUsed = Math.max(0, user.storageUsed - file.size);
//     await user.save();

//     // Delete file record
//     await File.findByIdAndDelete(file._id);

//     res.json({
//       message: 'File deleted successfully'
//     });
//   } catch (error) {
//     console.error('File deletion error:', error);
//     res.status(500).json({
//       error: {
//         message: 'File deletion failed',
//         code: 'DELETE_ERROR'
//       }
//     });
//   }
// });

// // @route   POST /api/files/:id/share
// // @desc    Share file with other users
// // @access  Private
// router.post('/:id/share', authenticate, requireFileOwnership, [
//   body('userIds')
//     .isArray()
//     .withMessage('userIds must be an array')
//     .notEmpty()
//     .withMessage('At least one user ID is required'),
//   body('permissions')
//     .optional()
//     .isIn(['read', 'write'])
//     .withMessage('Permissions must be read or write')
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

//     const { userIds, permissions = 'read' } = req.body;
//     const file = req.file;

//     // Validate user IDs
//     const users = await User.find({ _id: { $in: userIds } });
//     if (users.length !== userIds.length) {
//       return res.status(400).json({
//         error: {
//           message: 'One or more user IDs are invalid',
//           code: 'INVALID_USER_IDS'
//         }
//       });
//     }

//     // Add users to shared list
//     userIds.forEach(userId => {
//       const existingShare = file.sharedWith.find(
//         share => share.user.toString() === userId
//       );
      
//       if (!existingShare) {
//         file.sharedWith.push({
//           user: userId,
//           permissions,
//           sharedAt: new Date()
//         });
//       }
//     });

//     await file.save();

//     res.json({
//       message: 'File shared successfully',
//       data: {
//         file: {
//           id: file._id,
//           sharedWith: file.sharedWith
//         }
//       }
//     });
//   } catch (error) {
//     console.error('File sharing error:', error);
//     res.status(500).json({
//       error: {
//         message: 'File sharing failed',
//         code: 'SHARING_ERROR'
//       }
//     });
//   }
// });

// // @route   GET /api/files/public
// // @desc    Get public files
// // @access  Public
// router.get('/public/list', optionalAuth, [
//   query('page')
//     .optional()
//     .isInt({ min: 1 })
//     .withMessage('Page must be a positive integer'),
//   query('limit')
//     .optional()
//     .isInt({ min: 1, max: 100 })
//     .withMessage('Limit must be between 1 and 100')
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

//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 20;
//     const skip = (page - 1) * limit;

//     const files = await File.find({ isPublic: true })
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limit)
//       .populate('owner', 'username profile.firstName profile.lastName')
//       .select('-__v');

//     const total = await File.countDocuments({ isPublic: true });
//     const totalPages = Math.ceil(total / limit);

//     res.json({
//       message: 'Public files retrieved successfully',
//       data: {
//         files,
//         pagination: {
//           currentPage: page,
//           totalPages,
//           totalFiles: total,
//           hasNext: page < totalPages,
//           hasPrev: page > 1
//         }
//       }
//     });
//   } catch (error) {
//     console.error('Public files fetch error:', error);
//     res.status(500).json({
//       error: {
//         message: 'Failed to fetch public files',
//         code: 'PUBLIC_FILES_ERROR'
//       }
//     });
//   }
// });

// // Helper function to extract metadata from files
// function extractMetadata(file) {
//   const metadata = {};
  
//   // For images, you could use libraries like 'sharp' to extract dimensions
//   // For PDFs, you could use 'pdf-parse' to extract page count
//   // This is a basic implementation
  
//   if (file.mimetype.startsWith('image/')) {
//     // Placeholder for image metadata extraction
//     metadata.type = 'image';
//   } else if (file.mimetype === 'application/pdf') {
//     // Placeholder for PDF metadata extraction
//     metadata.type = 'document';
//   }
  
//   return metadata;
// }

// module.exports = router;