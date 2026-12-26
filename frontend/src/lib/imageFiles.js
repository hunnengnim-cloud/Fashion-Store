export const SUPPORTED_IMAGE_ACCEPT = '.webp,.jpg,.png,.avif';

const SUPPORTED_IMAGE_EXTENSIONS = ['webp', 'jpg', 'png', 'avif'];
const SUPPORTED_IMAGE_TYPES = ['image/webp', 'image/jpeg', 'image/png', 'image/avif'];

export const isSupportedImageFile = (file) => {
  const extension = file.name?.toLowerCase().split('.').pop();

  return SUPPORTED_IMAGE_EXTENSIONS.includes(extension)
    && (!file.type || SUPPORTED_IMAGE_TYPES.includes(file.type));
};
