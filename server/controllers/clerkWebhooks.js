
import User from "../models/User.js";
import { Webhook } from "svix";

const clerkWebhooks = async (req, res) => {
    try {
        // 1. Initialize Svix Webhook
        const whook = new Webhook(process.env.CLERK_WEBHOOK_SECRET);

        // 2. Get Svix Headers
        const headers = {
            "svix-id": req.headers["svix-id"],
            "svix-timestamp": req.headers["svix-timestamp"],
            "svix-signature": req.headers["svix-signature"],
        };

        // 3. Get Original Raw Request Body
        const payload = req.body.toString("utf8");

        // 4. Verify Webhook Signature
        whook.verify(payload, headers);

        // 5. Parse Verified Payload
        const { data, type } = JSON.parse(payload);

        // 6. Prepare User Data
        const primaryEmail = data.email_addresses?.find(
            (email) => email.id === data.primary_email_address_id
        )?.email_address || data.email_addresses?.[0]?.email_address;

        const userData = {
            _id: data.id,
            username: `${data.first_name || ""} ${data.last_name || ""}`.trim() || "User",
            email: primaryEmail,
            image: data.image_url || "",
        };

        // 7. Handle Webhook Events
        switch (type) {
            case "user.created":
            case "user.updated": {
                if (!userData.email) {
                    throw new Error("User email not found");
                }

                await User.findByIdAndUpdate(
                    data.id,
                    { $set: userData },
                    { upsert: true, new: true, runValidators: true }
                );
                break;
            }

            case "user.deleted": {
                await User.findByIdAndDelete(data.id);
                break;
            }

            default:
                console.log("Unhandled Clerk event:", type);
                break;
        }

        // 8. Send Success Response
        return res.status(200).json({
            success: true,
            message: "Webhook received successfully",
        });

    } catch (error) {
        console.error("Clerk Webhook Error:", error.message);

        return res.status(400).json({
            success: false,
            message: error.message,
        });
    }
};

export default clerkWebhooks;