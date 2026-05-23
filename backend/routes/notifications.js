const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { authorize } = require('../middleware/auth');

// GET my notifications
router.get('/my', authorize('student', 'manager', 'admin'), async (req, res, next) => {
  try {
    const { role, id } = req.user;
    
    // Find notifications targeted at "All", the user's role (e.g. "Student"), or specifically the user's ID
    const notifications = await Notification.find({
      $or: [
        { targetRole: 'All' },
        { targetRole: role.charAt(0).toUpperCase() + role.slice(1) },
        { targetUser: id }
      ]
    }).sort({ date: -1 }).limit(20);

    res.status(200).json({ success: true, data: notifications });
  } catch (err) {
    next(err);
  }
});

// PATCH mark notification as read
router.patch('/:id/read', authorize('student', 'manager', 'admin'), async (req, res, next) => {
  try {
    // Note: Since notifications can be broadcast to roles, modifying a shared notification record 
    // as read would mark it read for everyone. In a production app, a read-receipt table is better.
    // For simplicity in this demo, if it's a specific user notification, we mark it read. 
    // If it's a broadcast, we don't truly persist 'read' for all, but let's just update it if they are the target.
    
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ success: false, message: 'Not found' });

    if (notification.targetUser && notification.targetUser.toString() === req.user.id) {
       notification.read = true;
       await notification.save();
    }
    
    res.status(200).json({ success: true, data: notification });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
