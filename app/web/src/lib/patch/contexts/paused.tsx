import React from 'react';

export const PausedContext = React.createContext<boolean>(false);

export const PausedContextProvider: React.FC<
	React.PropsWithChildren<{ paused: boolean }>
> = ({ children, paused }) => (
	<PausedContext.Provider value={paused}>{children}</PausedContext.Provider>
);
