import isCallable from 'is-callable';

interface NodeEntry {
	node: Object;
	epoch: number;
	moduleId: string;
}

const nodes = new Map<string, NodeEntry>();
const destroyed = new WeakSet<Object>();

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
		moduleId: string,
		epoch: number,
		nodeFactory: () => NodeType,
	): NodeType {
		const existing = nodes.get(moduleId);
		if (existing) {
			if (existing.epoch === epoch) {
				return existing.node as NodeType;
			}
			this.destroy(moduleId);
		}
		const node = nodeFactory();
		nodes.set(moduleId, { node, epoch, moduleId });
		return node;
	},

	wasDestroyed(node: Object): boolean {
		return destroyed.has(node);
	},

	currentEpoch(moduleId: string): number | undefined {
		return nodes.get(moduleId)?.epoch;
	},

	destroy(cacheKey: string): void {
		const entry = nodes.get(cacheKey);
		if (!entry) {
			return;
		}
		nodes.delete(cacheKey);
		destroyed.add(entry.node);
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