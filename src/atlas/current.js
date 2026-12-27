let atlas = null;
/** What lies above the place while it is being built: the map, or on the tour the page around it. */
export const currentAtlas = () => atlas;
export const setAtlas = (next) => {
  atlas = next;
};
