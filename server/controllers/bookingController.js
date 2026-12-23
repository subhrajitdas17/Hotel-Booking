import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Rooms.js";


// Function to check availability of room
const checkAvailibility = async ({ checkInDate, CheckOutDate, room }) => {
    try {
        const bookings = await Booking.find({
            room,
            checkInDate: {$lte: CheckOutDate},
            CheckOutDate: {$gte: checkInDate},
        });

        const isAvailable = bookings.length === 0;
        return isAvailable;
        
    } catch (error) {
        console.error(error.message);
    }
}


// API to check availability of room
// POST /api/bookings/check-availibility
export const checkAvailibilityAPI = async (req, res)=>{
    try {
        const { room, checkInDate, CheckOutDate } = req.body;
        const isAvailable = await checkAvailibility({ checkInDate, CheckOutDate, room });
        res.json({ success: true, isAvailable});
    } catch (error) {
        res.json({ success: false, message: error.message});      
    }
}


// API to create a new booking
// POST /api/bookings/book
export const createBooking = async (req, res)=>{
    try {
        const { room, checkInDate, CheckOutDate, guests } = req.body;
        const user = req.user._id
        
        // before booking check availability
        const isAvailable = await checkAvailibility({ 
            checkInDate,
            CheckOutDate, 
            room 
        });

        if(!isAvailable){
            res.json({ success: false, message: "Room Is Not Available"})
        }
        
        // Get total price form room
        const roomData = await Room.findById(room).populate("hotel");
        let totalPrice = roomData.pricePerNight;
        
        // Calculate total price based on nights
        const checkIn = new Date(checkInDate)
        const checkOut = new Date(CheckOutDate)
        const timeDiff = checkOut.getTime() - checkIn.getTime();
        const nights = Math.ceil(timeDiff / (1000 * 3600 * 24));
        
        totalPrice *= nights;
        
        const booking = await Booking.create({
            user, 
            room,
            hotel: roomData.hotel._id,
            guests: +guests,
            checkInDate,
            checkOutDate,
            totalPrice
        })

        res.json({ success: true, message: "Booking Created Successfully" });
        
    } catch (error) {
        console.log(error);        
        res.json({ success: false, message: "Failed To Create Booking" });        
    }
}


// API to get all bookings for a user
// GET /api/bookings/user
export const getUserBookings = async (req, res)=>{
    try {
        const user = req.user._id
        const bookings = await Booking.find({user}).populate("room hotel").sort({createdAt: -1})
        res.json({ success: true, bookings })
    } catch (error) {
        res.json({ success: false, message: "Failed To Fetch Bookings" });                
    }
}

export const getHotelBookings = async (req, res)=>{
    try {
        const hotel = await Hotel.findOne({owner: req.auth.userId})
        if(!hotel){
            return res.json({ success: false, message: "No Hotel Found" });     
        }
        const bookings = await Booking.find({ hotel: hotel._id }).populate("room hotel user").sort({ createdAt: -1 });

        // Total Bookings
        const totalBookings = bookings.length;

        // Total Revenue
        const totalRevenue = bookings.reduce((acc, booking)=> acc + booking.totalPrice, 0);
        res.json({ success: true, dashboardData: {totalBookings, totalRevenue, bookings} });
    } catch (error) {
        res.json({ success: false, message: "Failed To Fetch Bookings" });        
    }
}