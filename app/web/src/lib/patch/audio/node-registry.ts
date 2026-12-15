const nodes = new Map<string, Object>();

export const nodeRegistry = {
	getOrBuild<NodeType extends Object>(
		cacheKey: string,
		nodeFactory: () => NodeType,
	): NodeType {
		if (!nodes.has(cacheKey)) {
			nodes.set(cacheKey, nodeFactory());
		}
		return nodes.get(cacheKey) as NodeType;
	},

	destroy(cacheKey: string): void {
		nodes.delete(cacheKey);
	},
};