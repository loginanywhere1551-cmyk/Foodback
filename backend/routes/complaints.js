const express = require('express');
const router = express.Router();
const Complaint = require('../models/Complaint');
const Student = require('../models/Student');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/auth');

// @desc    Submit a new complaint
// @route   POST /api/complaints
// @access  Private/Student
router.post('/', protect, authorize('student'), async (req, res, next) => {
  try {
    const { category, title, description } = req.body;

    if (!category || !title || !description) {
      return res.status(400).json({ success: false, message: 'Please provide category, title and description' });
    }

    const complaint = await Complaint.create({
      student: req.user.id,
      category,
      title,
      description,
      status: 'Pending',
      date: new Date()
    });

    const notification = await Notification.create({
      targetRole: 'Manager',
      title: `New Complaint: ${category}`,
      message: title
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('complaint_new', complaint);
      io.emit('notification_new', notification);
    }

    res.status(201).json({ success: true, data: complaint });
  } catch (err) {
    next(err);
  }
});

// @desc    Get student's own complaints
// @route   GET /api/complaints/my
// @access  Private/Student
router.get('/my', protect, authorize('student'), async (req, res, next) => {
  try {
    const complaints = await Complaint.find({ student: req.user.id })
      .sort({ date: -1 });

    res.json({ success: true, data: complaints });
  } catch (err) {
    next(err);
  }
});

// @desc    Get all complaints for manager's hostel
// @route   GET /api/complaints/all
// @access  Private/Manager
router.get('/all', protect, authorize('manager'), async (req, res, next) => {
  try {
    const hostel = req.user.hostel;

    // Find student IDs in this hostel
    const students = await Student.find({ hostel }).select('_id');
    const ids = students.map(s => s._id);

    const complaints = await Complaint.find({ student: { $in: ids } })
      .populate('student', 'name rollNumber roomNumber')
      .sort({ date: -1 });

    res.json({ success: true, data: complaints });
  } catch (err) {
    next(err);
  }
});

// @desc    Update complaint status (Resolve)
// @route   PATCH /api/complaints/:id
// @access  Private/Manager
router.patch('/:id', protect, authorize('manager'), async (req, res, next) => {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    // Double-check student belongs to manager's hostel
    const student = await Student.findById(complaint.student);
    if (!student || student.hostel !== req.user.hostel) {
      return res.status(403).json({ success: false, message: 'Not authorized to manage this complaint' });
    }

    complaint.status = req.body.status || 'Resolved';
    await complaint.save();

    const notification = await Notification.create({
      targetRole: 'Student',
      targetUser: complaint.student,
      title: `Complaint Updated`,
      message: `Your complaint "${complaint.title}" is now ${complaint.status}`
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('complaint_updated', complaint);
      io.emit('notification_new', notification);
    }

    res.json({ success: true, data: complaint });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
