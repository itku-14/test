const CLOUDINARY_URL = 'https://api.cloudinary.com/v1_1/ddcagzxce/image/upload';
const UPLOAD_PRESET = 'h93knqnn';

/**
 * Uploads a local image URI to Cloudinary and returns the secure URL.
 * @param {string} imageUri - Local URI of the image (from ImagePicker)
 * @returns {Promise<string>} - Cloudinary secure URL
 */
export const uploadImageToCloudinary = async (imageUri) => {
    const filename = imageUri.split('/').pop();
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';

    const formData = new FormData();
    formData.append('file', { uri: imageUri, name: filename, type });
    formData.append('upload_preset', UPLOAD_PRESET);

    const response = await fetch(CLOUDINARY_URL, {
        method: 'POST',
        body: formData,
        // Do NOT set Content-Type manually — React Native sets it automatically
        // with the correct multipart/form-data boundary
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Cloudinary upload failed');
    }

    const data = await response.json();
    return data.secure_url;
};
