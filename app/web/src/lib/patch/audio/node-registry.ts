import isCallable from 'is-callable';

interface NodeEntry {
	node: Object;
	epoch: number;
	moduleId: string;
}

const nodes = new Map<string, NodeEntry>();

const disconnect = (entry: NodeEntry): void => {
	if (
		entry.node &&
		'disconnect' in entry.node &&
		isCallable((entry.node as { disconnect: unknown }).disconnect)
	) {
		try {
			(entry.node as { disconnect: () => void }).disconnect();
		} catch (e) {
			console.warn(e);
		}
	}
};

export const nodeRegistry = {
	getOrBuild<NodeType extends Object>(
		cacheKey: string,
		epoch: number,
		moduleId: string,
		nodeFactory: () => NodeType,
	): NodeType {
		const existing = nodes.get(cacheKey);
		if (existing) {
			return existing.node as NodeType;
		}
		const node = nodeFactory();
		nodes.set(cacheKey, { node, epoch, moduleId });
		return node;
	},

	destroy(cacheKey: string): void {
		const entry = nodes.get(cacheKey);
		if (!entry) {
			return;
		}
		nodes.delete(cacheKey);
		disconnect(entry);
	},

	sweep(isStale: (entry: NodeEntry, cacheKey: string) => boolean): void {
		for (const [cacheKey, entry] of nodes) {
			if (isStale(entry, cacheKey)) {
				this.destroy(cacheKey);
			}
		}
	},

	sweepAll(): void {
		for (const cacheKey of [...nodes.keys()]) {
			this.destroy(cacheKey);
		}
	},
};