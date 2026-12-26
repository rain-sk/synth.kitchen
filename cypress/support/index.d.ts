declare namespace Cypress {
	interface Chainable<Subject = any> {
		apiSignIn(email: string): Chainable<string>;
		register(email: string, password?: string): Chainable<void>;
		login(email: string, password?: string): Chainable<void>;
		delete(email: string, password?: string): Chainable<void>;
		loginByApi(email: string, password?: string): Chainable<string>;
		deleteUserByApi(
			email: string,
			password?: string,
		): Chainable<{ status: number; body: unknown }>;
		seedPatch(
			email: string,
			password: string,
			patch: object,
			existingJwt?: string,
		): Chainable<string>;
		deletePatchByApi(id: string, jwt: string): Chainable<void>;
		waitSettled(selector: string, timeout?: number): Chainable<void>;
		visitEditor(path?: string, extra?: object): Chainable<void>;
	}
}
