/** Browsers load the picture by its address. */
export const noticePicture = async (id: string): Promise<string | undefined> => `/notices/${id}.webp`;
