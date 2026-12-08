const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const TravelStory = require("../models/travelStory.model");
const config = require("../config");

const placeholderImgUrl = `${config.baseUrl}/assets/placeholder.png`;

// Deletes a story's image file from disk. Best effort: a missing file
// should never fail the request that triggered it.
function removeImageFile(imageUrl) {
    if (!imageUrl) return;
    const filePath = path.join(config.paths.uploads, path.basename(imageUrl));
    fs.unlink(filePath, (err) => {
        if (err && err.code !== "ENOENT") {
            console.error("Failed to delete image:", err.message);
        }
    });
}

// 'Kyoto, temple "Namche Bazaar"' -> ["Kyoto", "temple", "Namche Bazaar"].
// Kept in sync with splitKeywords in frontend/src/utils/keywords.js.
function splitKeywords(query) {
    const found = [];
    for (const m of String(query).matchAll(/"([^"]+)"|[^\s,"]+/g)) {
        const keyword = (m[1] ?? m[0]).trim();
        if (keyword && !found.some((k) => k.toLowerCase() === keyword.toLowerCase())) found.push(keyword);
    }
    return found;
}

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Trims a Drive link and checks it's an http(s) URL. Returns { value } or
// { error } with a message for the client. Empty means "no link".
function parseDriveLink(raw) {
    const link = typeof raw === "string" ? raw.trim() : "";
    if (!link) return { value: "" };
    try {
        const url = new URL(link);
        if (url.protocol === "https:" || url.protocol === "http:") return { value: url.toString() };
    } catch {
        // fall through to the error below
    }
    return { error: "Drive link must be a valid http(s) URL" };
}

// POST /add-travel-story
async function addStory(req, res) {
    const { title, story, visitedLocation, imageUrl, visitedDate } = req.body;
    const { userId } = req.user;

    if (!title || !story || !visitedLocation || !visitedDate || !imageUrl) {
        return res.status(400).json({ error: true, message: "all fields are required" });
    }
    const driveLink = parseDriveLink(req.body.driveLink);
    if (driveLink.error) {
        return res.status(400).json({ error: true, message: driveLink.error });
    }

    const travelStory = new TravelStory({
        title,
        story,
        visitedLocation,
        userId,
        imageUrl,
        visitedDate: new Date(parseInt(visitedDate)),
        driveLink: driveLink.value,
    });
    await travelStory.save();

    res.status(201).json({ story: travelStory, message: "Added Successfully" });
}

// GET /get-all-stories
async function getAllStories(req, res) {
    const { userId } = req.user;
    const stories = await TravelStory.find({ userId }).sort({ isFavourite: -1 });
    res.status(200).json({ stories });
}

// PUT /edit-story/:id
async function editStory(req, res) {
    const { id } = req.params;
    const { title, story, visitedLocation, imageUrl, visitedDate } = req.body;
    const { userId } = req.user;

    if (!title || !story || !visitedLocation || !visitedDate) {
        return res.status(400).json({ error: true, message: "All fields are required" });
    }
    const driveLink = parseDriveLink(req.body.driveLink);
    if (driveLink.error) {
        return res.status(400).json({ error: true, message: driveLink.error });
    }

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "travel story not found" });
    }

    travelStory.title = title;
    travelStory.story = story;
    travelStory.visitedLocation = visitedLocation;
    travelStory.imageUrl = imageUrl || placeholderImgUrl;
    travelStory.visitedDate = new Date(parseInt(visitedDate));
    // clients that don't send the field leave the existing link alone
    if (req.body.driveLink !== undefined) travelStory.driveLink = driveLink.value;
    await travelStory.save();

    res.status(200).json({ story: travelStory, message: "updateSuccessfull" });
}

// DELETE /delete-story/:id
async function deleteStory(req, res) {
    const { id } = req.params;
    const { userId } = req.user;

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "Travel Story not found" });
    }

    await travelStory.deleteOne();
    [travelStory.imageUrl, travelStory.memorableImage, ...travelStory.gallery].forEach(removeImageFile);

    res.status(200).json({ message: "Travel story deleted successfully" });
}

const MAX_GALLERY_PHOTOS = 6;

// Only images uploaded through /image-upload may be attached as photos.
function isUploadedImageUrl(value) {
    try {
        return new URL(value).pathname.startsWith("/uploads/");
    } catch {
        return false;
    }
}

// PUT /stories/:id/photos - set the gallery frames and/or the memorable photo.
// Files that are dropped or replaced are deleted from disk.
async function updatePhotos(req, res) {
    const { id } = req.params;
    const { userId } = req.user;
    const { gallery, memorableImage } = req.body;

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "Travel story not found" });
    }

    const before = [travelStory.memorableImage, ...travelStory.gallery].filter(Boolean);

    if (gallery !== undefined) {
        if (!Array.isArray(gallery) || gallery.length > MAX_GALLERY_PHOTOS) {
            return res.status(400).json({ error: true, message: `Gallery holds up to ${MAX_GALLERY_PHOTOS} photos` });
        }
        // empty strings are empty frames, kept so each photo stays in its frame
        if (!gallery.every((url) => url === "" || isUploadedImageUrl(url))) {
            return res.status(400).json({ error: true, message: "Gallery photos must be uploaded images" });
        }
        travelStory.gallery = gallery;
    }
    if (memorableImage !== undefined) {
        if (memorableImage !== "" && !isUploadedImageUrl(memorableImage)) {
            return res.status(400).json({ error: true, message: "The memorable photo must be an uploaded image" });
        }
        travelStory.memorableImage = memorableImage;
    }
    await travelStory.save();

    // Keep any file the story still uses elsewhere (e.g. moved between frames).
    const after = new Set([travelStory.imageUrl, travelStory.memorableImage, ...travelStory.gallery]);
    before.filter((url) => !after.has(url)).forEach(removeImageFile);

    res.status(200).json({ story: travelStory, message: "Photos updated" });
}

// PUT /update-is-favourite/:id
async function updateIsFavourite(req, res) {
    const { id } = req.params;
    const { userId } = req.user;
    const { isFavourite } = req.body;

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "Travel story not found" });
    }

    travelStory.isFavourite = isFavourite;
    await travelStory.save();

    res.status(200).json({ story: travelStory, message: "update Successful" });
}

// GET /search?query=
async function searchStories(req, res) {
    const { query } = req.query;
    const { userId } = req.user;

    if (!query) {
        return res.status(400).json({ error: true, message: "query is required" });
    }

    // Every keyword must appear somewhere in the story (title, text or a place),
    // so "kyoto temple" finds stories mentioning both. Keywords are matched
    // literally, not as regex.
    const keywords = splitKeywords(query);
    if (keywords.length === 0) {
        return res.status(400).json({ error: true, message: "query is required" });
    }

    const stories = await TravelStory.find({
        userId,
        $and: keywords.map((keyword) => {
            const pattern = new RegExp(escapeRegex(keyword), "i");
            return {
                $or: [{ title: pattern }, { story: pattern }, { visitedLocation: pattern }],
            };
        }),
    }).sort({ isFavourite: -1 });

    res.status(200).json({ stories });
}

// GET /travel-stories/filter?startDate=&endDate=
async function filterStoriesByDate(req, res) {
    const { startDate, endDate } = req.query;
    const { userId } = req.user;

    if (!startDate || !endDate) {
        return res.status(400).json({ error: true, message: "Start date and end date are required." });
    }

    const start = new Date(parseInt(startDate));
    const end = new Date(parseInt(endDate));
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: true, message: "Invalid date format." });
    }

    const stories = await TravelStory.find({
        userId,
        visitedDate: { $gte: start, $lte: end },
    }).sort({ isFavourite: -1 });

    res.status(200).json({ stories });
}

// POST /stories/:id/share - generate (or reuse) a public link
async function shareStory(req, res) {
    const { id } = req.params;
    const { userId } = req.user;

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "Travel story not found" });
    }

    if (!travelStory.shareId) {
        travelStory.shareId = crypto.randomBytes(12).toString("hex");
        await travelStory.save();
    }

    res.status(200).json({
        error: false,
        shareId: travelStory.shareId,
        message: "Story is now shareable",
    });
}

// DELETE /stories/:id/share - revoke the public link
async function unshareStory(req, res) {
    const { id } = req.params;
    const { userId } = req.user;

    const travelStory = await TravelStory.findOne({ _id: id, userId });
    if (!travelStory) {
        return res.status(404).json({ error: true, message: "Travel story not found" });
    }

    travelStory.shareId = null;
    await travelStory.save();

    res.status(200).json({ error: false, message: "Sharing disabled" });
}

// GET /shared/:shareId - public read-only view, no auth
async function getSharedStory(req, res) {
    const { shareId } = req.params;

    const travelStory = await TravelStory.findOne({ shareId }).select("-userId");
    if (!travelStory) {
        return res.status(404).json({
            error: true,
            message: "This story is not shared or the link is invalid",
        });
    }

    res.status(200).json({ story: travelStory });
}

module.exports = {
    addStory,
    getAllStories,
    editStory,
    deleteStory,
    updateIsFavourite,
    updatePhotos,
    searchStories,
    filterStoriesByDate,
    shareStory,
    unshareStory,
    getSharedStory,
    removeImageFile,
};
