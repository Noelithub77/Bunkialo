/** "AB-211" as the map and doors write it: "AB 211". */
export const roomName = (room = "") => room.replace(/^([A-Z]{2})-(?=\d)/, "$1 ");
