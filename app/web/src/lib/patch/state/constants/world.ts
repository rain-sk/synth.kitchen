// The scroll world (#world inside #patch) sits one viewport away from the
// scroll origin in each direction, so the canvas scrolls open in all four.
// Content (state) coordinates are relative to #world's border box; anything
// converting between #patch scroll space and content space goes through here.
// worldOffset tracks #world's live top/left margin: import-time initial value
// (the cable layer measures endpoints in layout effects, which run before the
// backdrop's mount effect), then kept in step with every edge growth.
export const worldOffset = {
	x: typeof window === 'undefined' ? 0 : window.innerWidth,
	y: typeof window === 'undefined' ? 0 : window.innerHeight,
};