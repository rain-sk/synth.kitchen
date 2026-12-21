import React, { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'wouter';
import { usePathname, useSearch } from 'wouter/use-browser-location';
import { AuthContext } from '../../../../api/auth/context';

export const Nav: React.FC = () => {
	const { user, loading } = useContext(AuthContext);
	const pathname = usePathname();
	const search = useSearch();

	const authenticated = !loading && user !== undefined;

	const inEditor = pathname.startsWith('/patch');
	const authHref = (mode: 'login') => {
		const params = new URLSearchParams(search);
		params.set('auth', mode);
		return `${pathname}?${params.toString()}`;
	};

	const [menuOpen, setMenuOpen] = useState(false);
	const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});
	const profileRef = useRef<HTMLDivElement>(null);
	const profileBtnRef = useRef<HTMLButtonElement>(null);
	const menuRef = useRef<HTMLUListElement>(null);

	const openMenu = () => {
		const rect = profileBtnRef.current?.getBoundingClientRect();
		if (rect) {
			setMenuStyle({
				position: 'fixed',
				top: rect.bottom + 2,
				right: Math.max(8, window.innerWidth - rect.right),
			});
		}
		setMenuOpen(true);
	};

	useEffect(() => {
		if (!menuOpen) return;
		const onDown = (e: MouseEvent) => {
			const target = e.target as Node;
			if (profileRef.current?.contains(target) || menuRef.current?.contains(target)) return;
			setMenuOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				setMenuOpen(false);
				profileBtnRef.current?.focus();
			}
		};
		const onScroll = () => setMenuOpen(false);
		document.addEventListener('mousedown', onDown);
		document.addEventListener('keydown', onKey);
		window.addEventListener('scroll', onScroll, true);
		return () => {
			document.removeEventListener('mousedown', onDown);
			document.removeEventListener('keydown', onKey);
			window.removeEventListener('scroll', onScroll, true);
		};
	}, [menuOpen]);

	return (
		<nav>
			<section>
				<div className="logo">
					<Link to="/" aria-label="synth kitchen">
						<svg
							width="40"
							height="40"
							viewBox="0 0 40 40"
							xmlns="http://www.w3.org/2000/svg"
						>
							<text
								x="50%"
								y="50%"
								dominantBaseline="middle"
								textAnchor="middle"
								fill="white"
								fontSize="24"
								fontFamily="Arial, sans-serif"
								fontWeight="bold"
							>
								SK
							</text>
						</svg>
					</Link>
				</div>
				<ul className="nav-links">
					{authenticated && (
						<li>
							<Link to="/dashboard">Dashboard</Link>
						</li>
					)}
					<li>
						<Link to="/patch/random">Random</Link>
					</li>
					<li>
						<a id="blank" href="/patch/new?blank=1">
							Blank
						</a>
					</li>
				</ul>
			</section>
			<div className="nav-right">
				{loading ? null : authenticated ? (
					<div className="nav-profile" ref={profileRef}>
						<button
							ref={profileBtnRef}
							type="button"
							id="nav-profile"
							className="nav-profile-btn"
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							aria-label="Profile menu"
							onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
						>
							<svg
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
								aria-hidden="true"
							>
								<circle cx="12" cy="8" r="4" />
								<path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
							</svg>
						</button>
						{menuOpen &&
							createPortal(
								<ul
									ref={menuRef}
									className="nav-profile-menu"
									role="menu"
									style={menuStyle}
									onClick={() => setMenuOpen(false)}
								>
								{user?.admin && (
									<li role="none">
										<Link role="menuitem" to="/admin">
											Admin
										</Link>
									</li>
								)}
								<li role="none">
									<Link role="menuitem" to="/account">
										Account
									</Link>
								</li>
								<li role="none">
									<a role="menuitem" href="/logout">
										Logout
									</a>
								</li>
								<li role="none">
									<Link role="menuitem" to="/about">
										About
									</Link>
								</li>
							</ul>,
							document.body
						)}
				</div>
				) : (
					<ul className="nav-links">
						<li>
							<Link
								id="nav-login"
								to={inEditor ? authHref('login') : '/login'}
							>
								Sign in
							</Link>
						</li>
						<li>
							<Link to="/about">About</Link>
						</li>
					</ul>
				)}
			</div>
		</nav>
	);
};
