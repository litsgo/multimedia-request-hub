import { supabase } from '@/integrations/supabase/client';
import { randomId } from '@/hooks/useRequests';

export const AVATAR_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const AVATAR_MAX_INPUT_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE_PX = 320;

// Center-crops an image to a square and scales it down, so every display picture is small
// (a few dozen KB) no matter how large the original photo was.
export async function resizeToSquareJpeg(file: File, size = AVATAR_SIZE_PX): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not process this image.');

  context.fillStyle = '#ffffff'; // transparent PNGs get a white background in JPEG
  context.fillRect(0, 0, size, size);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Unable to prepare this image.'))), 'image/jpeg', 0.85);
  });
}

// Uploads a new display picture for the signed-in user and removes the previous one.
// The public URL and storage path are kept in the user's account details.
export async function uploadAvatar(file: File): Promise<string> {
  if (!AVATAR_ACCEPTED_TYPES.includes(file.type)) throw new Error('Please choose a JPG, PNG, WebP, or GIF image.');
  if (file.size > AVATAR_MAX_INPUT_BYTES) throw new Error('Please choose an image that is 5 MB or smaller.');

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Please sign in again to change your picture.');

  const image = await resizeToSquareJpeg(file);
  const path = `${user.id}/${Date.now()}-${randomId()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, image, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw uploadError;

  const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
  const previousPath = user.user_metadata?.avatar_path;
  const { error: updateError } = await supabase.auth.updateUser({ data: { avatar_url: publicUrl, avatar_path: path } });
  if (updateError) {
    await supabase.storage.from('avatars').remove([path]);
    throw updateError;
  }

  if (typeof previousPath === 'string' && previousPath && previousPath !== path) {
    await supabase.storage.from('avatars').remove([previousPath]);
  }
  return publicUrl;
}

// Removes the signed-in user's display picture.
export async function removeAvatar(): Promise<void> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error('Please sign in again to change your picture.');

  const previousPath = user.user_metadata?.avatar_path;
  const { error } = await supabase.auth.updateUser({ data: { avatar_url: null, avatar_path: null } });
  if (error) throw error;
  if (typeof previousPath === 'string' && previousPath) {
    await supabase.storage.from('avatars').remove([previousPath]);
  }
}
