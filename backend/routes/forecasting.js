const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const Forecast = require('../models/Forecast');
const { protect, authorize } = require('../middleware/auth');

// @desc    Get AI forecasting predictions
// @route   GET /api/forecasting
// @access  Private/Manager
router.get('/', protect, authorize('manager'), async (req, res, next) => {
  try {
    const { date, mealType, isExamSeason, weather, isHoliday } = req.query;

    if (!date || !mealType) {
      return res.status(400).json({ success: false, message: 'Please specify date and mealType' });
    }

    const hostel = req.user.hostel;
    const todayStr = date;

    // 1. Get total students registered
    const totalStudents = await Student.countDocuments({ hostel });
    const studentIds = await Student.find({ hostel }).select('_id');
    const ids = studentIds.map(s => s._id);

    // 2. Get students marked absent for this meal
    const attendanceRecords = await Attendance.find({
      student: { $in: ids },
      date: todayStr
    });

    const mealKey = mealType.toLowerCase();
    let absentCount = 0;
    attendanceRecords.forEach(record => {
      if (record[mealKey] === 'Leave' || record[mealKey] === 'Absent') {
        absentCount++;
      }
    });

    // 3. Heuristics Model (Simulating AI regression)
    let predictedAttendance = totalStudents - absentCount;

    // Apply adjustments based on environmental factors
    if (isExamSeason === 'true') {
      predictedAttendance = Math.round(predictedAttendance * 0.9); // 10% decrease
    }
    if (isHoliday === 'true') {
      predictedAttendance = Math.round(predictedAttendance * 0.5); // 50% decrease (students go home)
    }

    const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'long' });
    if (dayName === 'Sunday' && mealType === 'Dinner') {
      predictedAttendance = Math.round(predictedAttendance * 0.7); // 30% decrease on Sunday dinner
    }

    if (weather === 'Rainy') {
      predictedAttendance = Math.round(predictedAttendance * 1.05); // 5% increase (fewer students eat out)
    }

    // Ensure predicted attendance is at least 0 and doesn't exceed total registered students
    predictedAttendance = Math.max(0, Math.min(predictedAttendance, totalStudents));

    // 4. Calculate portion recommendations
    // Roti: 2.5 rotis per student (only if lunch/dinner)
    const suggestedRoti = (mealType === 'Lunch' || mealType === 'Dinner') ? predictedAttendance * 2.5 : 0;
    
    // Rice: 0.12 kg per student for Lunch, 0.08 kg for Dinner
    let suggestedRiceQty = 0;
    if (mealType === 'Lunch') suggestedRiceQty = parseFloat((predictedAttendance * 0.12).toFixed(2));
    else if (mealType === 'Dinner') suggestedRiceQty = parseFloat((predictedAttendance * 0.08).toFixed(2));

    // Vegetables: 0.15 kg per student
    const suggestedVegQty = parseFloat((predictedAttendance * 0.15).toFixed(2));

    // 5. Save or update this forecast in the database
    let forecast = await Forecast.findOne({ date: todayStr, mealType });
    if (!forecast) {
      forecast = new Forecast({
        date: todayStr,
        mealType
      });
    }

    forecast.predictedAttendance = predictedAttendance;
    forecast.suggestedRoti = suggestedRoti;
    forecast.suggestedRiceQty = suggestedRiceQty;
    forecast.suggestedVegQty = suggestedVegQty;
    await forecast.save();

    res.json({
      success: true,
      data: {
        date,
        mealType,
        totalStudents,
        absentMarked: absentCount,
        predictedAttendance,
        suggestedRoti,
        suggestedRiceQty, // kg
        suggestedVegQty,  // kg
        isExamSeason: isExamSeason === 'true',
        weather: weather || 'Normal',
        isHoliday: isHoliday === 'true',
        dayOfWeek: dayName
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
