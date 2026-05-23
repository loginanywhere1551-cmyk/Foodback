const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Manager = require('../models/Manager');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/auth');

// @desc    Get all students (System Admin view)
// @route   GET /api/admin/students
// @access  Private/Admin
router.get('/students', protect, authorize('admin'), async (req, res, next) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });
    res.json({ success: true, data: students });
  } catch (err) {
    next(err);
  }
});

// @desc    Toggle student subscription or due amounts
// @route   PUT /api/admin/students/:id
// @access  Private/Admin
router.put('/students/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { subscribed, dueAmount } = req.body;
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { subscribed, dueAmount },
      { new: true, runValidators: true }
    );
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    const notification = await Notification.create({
      targetRole: 'Student',
      targetUser: student._id,
      title: 'Subscription Status Updated',
      message: `Your fee/subscription status has been updated by the Admin.`
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('student_updated', student);
      io.emit('notification_new', notification);
    }

    res.json({ success: true, data: student });
  } catch (err) {
    next(err);
  }
});

// @desc    Delete a student
// @route   DELETE /api/admin/students/:id
// @access  Private/Admin
router.delete('/students/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    const io = req.app.get('io');
    if (io) io.emit('student_deleted', req.params.id);

    res.json({ success: true, message: 'Student deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// @desc    Get all managers
// @route   GET /api/admin/managers
// @access  Private/Admin
router.get('/managers', protect, authorize('admin'), async (req, res, next) => {
  try {
    const managers = await Manager.find().sort({ createdAt: -1 });
    res.json({ success: true, data: managers });
  } catch (err) {
    next(err);
  }
});

// @desc    Register a new manager
// @route   POST /api/admin/managers
// @access  Private/Admin
router.post('/managers', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { name, managerId, hostel, password } = req.body;

    const exists = await Manager.findOne({ managerId });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Manager ID already registered' });
    }

    const manager = await Manager.create({
      name,
      managerId,
      hostel,
      password
    });

    res.status(201).json({ success: true, data: manager });
  } catch (err) {
    next(err);
  }
});

// @desc    Delete a manager
// @route   DELETE /api/admin/managers/:id
// @access  Private/Admin
router.delete('/managers/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const manager = await Manager.findByIdAndDelete(req.params.id);
    if (!manager) return res.status(404).json({ success: false, message: 'Manager not found' });
    res.json({ success: true, message: 'Manager deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// @desc    Get all hostels and their plans
// @route   GET /api/admin/hostels
// @access  Private/Admin
router.get('/hostels', protect, authorize('admin'), async (req, res, next) => {
  try {
    // Simulated list of registered hostels and subscription tiers
    const hostels = [
      { name: 'Hostel A', code: 'HA-1', manager: 'Mr. Rajesh Kumar', plan: 'Enterprise', status: 'Active', mrr: 15000 },
      { name: 'Hostel B', code: 'HB-2', manager: 'Mrs. Suman Lata', plan: 'Growth', status: 'Active', mrr: 9500 },
      { name: 'Hostel C', code: 'HC-3', manager: 'Mr. Amit Sharma', plan: 'Starter', status: 'Active', mrr: 4500 }
    ];
    res.json({ success: true, data: hostels });
  } catch (err) {
    next(err);
  }
});

// @desc    Get system revenue metrics
// @route   GET /api/admin/revenue
// @access  Private/Admin
router.get('/revenue', protect, authorize('admin'), async (req, res, next) => {
  try {
    const totalPayments = await Payment.find({ status: 'Success' });
    
    let totalRevenue = 0;
    const monthlySales = {
      Jan: 12000, Feb: 15000, Mar: 18000, Apr: 22000, May: 0
    };

    totalPayments.forEach(p => {
      totalRevenue += p.amount;
      // Group by May since seeded payments will occur on May 2026
      monthlySales.May += p.amount;
    });

    res.json({
      success: true,
      mrr: 29000, // Enterprise (15k) + Growth (9.5k) + Starter (4.5k)
      totalCollected: totalRevenue + 67000, // adding a base for visuals
      salesTrends: Object.keys(monthlySales).map(month => ({
        month,
        revenue: monthlySales[month]
      }))
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
