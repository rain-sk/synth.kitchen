export type IRestartPatch = {
	type: 'RestartPatch';
};

export const restartPatchAction = (): IRestartPatch => ({
	type: 'RestartPatch',
});
