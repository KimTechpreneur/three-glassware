/** Turns a path of this site, such as `items/beaker/`, into a link that works on GitHub Pages. */
export const to = (path = "") => `${import.meta.env.BASE_URL}${path}`;

export const HOME = "https://kimtechpreneur.github.io/three-glassware/";
export const REPO = "https://github.com/KimTechpreneur/three-glassware";
export const GUIDES = `${REPO}/tree/main/docs`;
