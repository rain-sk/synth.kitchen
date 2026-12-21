import React, { useState } from 'react';
import { Link } from 'wouter';
import { useTitle } from 'react-use';

import './styles.css';

type Lang = 'de' | 'en';

const LangToggle: React.FC<{ lang: Lang; setLang: (l: Lang) => void }> = ({
	lang,
	setLang,
}) => (
	<div className="legal-toggle" role="group" aria-label="language">
		<button
			type="button"
			className={lang === 'de' ? 'active' : ''}
			aria-pressed={lang === 'de'}
			onClick={() => setLang('de')}
		>
			Deutsch
		</button>
		<button
			type="button"
			className={lang === 'en' ? 'active' : ''}
			aria-pressed={lang === 'en'}
			onClick={() => setLang('en')}
		>
			English
		</button>
	</div>
);

const Shell: React.FC<{
	title: string;
	lang: Lang;
	setLang: (l: Lang) => void;
	children: React.ReactNode;
}> = ({ title, lang, setLang, children }) => (
	<main>
		<section className="legal">
			<h1>{title}</h1>
			<LangToggle lang={lang} setLang={setLang} />
			<div className="legal-body">{children}</div>
			<p className="legal-back">
				<Link to="/">synth.kitchen</Link>
			</p>
		</section>
	</main>
);

const Address: React.FC = () => (
	<address>
		Spencer Ford Rudnick (Rain)
		<br />
		Finowstraße 24
		<br />
		12045 Berlin
		<br />
		Deutschland
	</address>
);

const ImpressumDE: React.FC = () => (
	<>
		<h2>Angaben gemäß § 5 DDG</h2>
		<Address />
		<h2>Kontakt</h2>
		<p>
			E-Mail: <a href="mailto:contact@synth.kitchen">contact@synth.kitchen</a>
		</p>
		<h2>Umsatzsteuer</h2>
		<p>
			Es besteht kein Unternehmen im Sinne des UStG; eine
			Umsatzsteuer-Identifikationsnummer besteht nicht.
		</p>
		<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
		<p>
			Spencer Ford Rudnick (Rain), Finowstraße 24, 12045 Berlin.
		</p>
		<h2>Haftung für Inhalte</h2>
		<p>
			Als Anbieter sind wir für eigene Inhalte auf diesen Seiten nach den
			allgemeinen Gesetzen verantwortlich (§ 7 Abs. 1 DDG). Von uns gestellte
			Inhalte sind urheberrechtlich geschützt, sofern nicht anders angegeben.
		</p>
		<h2>Haftung für Links und Nutzer Inhalte</h2>
		<p>
			Unsere Angebote enthalten Links zu externen Websites, auf deren Inhalte wir
			keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch
			nicht Gewähr übernehmen; stets verantwortlich ist der jeweilige Anbieter.
			Zur Zeit der Verlinkung waren keine Rechtsverstöße erkennbar. Bei
			Bekanntwerden rechtswidriger Links werden wir diese umgehend entfernen.
		</p>
		<p>
			Von Nutzerinnen und Nutzern erstellte Inhalte (Patches, hochgeladene Audio-
			Beispiele, Benutzernamen) sind allein deren Verantwortung; sie werden bei
			Bekanntwerden von Rechtsverstößen entfernt.
		</p>
		<h2>Streitbeilegung</h2>
		<p>
			Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren
			vor einer Verbraucherschlichtungsstelle teilzunehmen. Die Plattform für
			Online-Streitbeilegung der EU wurde im Juli 2025 eingestellt; es wird kein
			ODR-Link angeboten.
		</p>
		<p className="legal-stand">Stand: Dezember 2026</p>
	</>
);

const ImpressumEN: React.FC = () => (
	<>
		<h2>Information according to § 5 DDG (German Digital Services Act)</h2>
		<Address />
		<h2>Contact</h2>
		<p>
			Email: <a href="mailto:contact@synth.kitchen">contact@synth.kitchen</a>
		</p>
		<h2>VAT</h2>
		<p>
			There is no company; no VAT identification number exists.
		</p>
		<h2>Responsible per § 18(2) MStV (German State Media Treaty)</h2>
		<p>Spencer Ford Rudnick (Rain), Finowstraße 24, 12045 Berlin, Germany.</p>
		<h2>Liability for content</h2>
		<p>
			As a service provider we are responsible for our own content on these pages
			under general law (§ 7(1) DDG). Content we publish is protected by copyright
			unless stated otherwise.
		</p>
		<h2>Liability for links and user content</h2>
		<p>
			Our pages may contain links to external websites whose content we cannot
			influence; we therefore accept no liability for it. The respective provider
			is always responsible. At the time of linking, no illegal content was
			recognisable; we will remove such links immediately upon becoming aware of
			violations.
		</p>
		<p>
			Content created by users (patches, uploaded audio samples, usernames) is the
			sole responsibility of its creators and will be removed upon notice of legal
			violations.
		</p>
		<h2>Dispute resolution</h2>
		<p>
			We are not willing and not obliged to participate in dispute resolution
			proceedings before a consumer arbitration board. The EU Online Dispute
			Resolution platform was shut down in July 2025; no ODR link is provided.
		</p>
		<p className="legal-stand">As of: December 2026</p>
	</>
);

const DatenschutzDE: React.FC = () => (
	<>
		<h2>1. Verantwortlicher</h2>
		<Address />
		<p>
			E-Mail: <a href="mailto:contact@synth.kitchen">contact@synth.kitchen</a>
		</p>
		<h2>2. Geltungsbereich</h2>
		<p>
			Diese Datenschutzerklärung gilt für die Website und API von synth.kitchen
			einschließlich des eigenbetriebenen Captcha-Dienstes auf cap.synth.kitchen.
			Andere Angebote (z. B. , ) werden nicht hierüber
			beschrieben.
		</p>
		<h2>3. Welche Daten wir verarbeiten, zu welchem Zweck, auf welcher Grundlage</h2>
		<h3>Konto</h3>
		<p>
			Bei der Anmeldung speichern wir Ihre E-Mail-Adresse. Rechtsgrundlage:
			Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung).
		</p>
		<h3>Anmeldung ohne Passwort</h3>
		<p>
			Es gibt keine Passwörter — synth.kitchen meldet sich ohne Passwort an: Sie
			erhalten einen kurzlebigen Code per E-Mail. Der Code ist nur wenige Minuten
			gültig und danach wertlos. Die Zustellung erfolgt über MailerSend (siehe
			Abschnitt 5). Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.
		</p>
		<h3>Ihre Inhalte</h3>
		<p>
			Von Ihnen erstellte Patches werden serverseitig gespeichert: Name, URL-Slug,
			Graph-Zustand und hochgeladene Audio-Beispiele. <strong>Patches sind
			standardmäßig öffentlich</strong> — Ihr Benutzername und der Patch sind für
			alle sichtbar. Sie können jeden Patch jederzeit löschen. Rechtsgrundlage:
			Art. 6 Abs. 1 lit. b DSGVO.
		</p>
		<h3>Sitzung</h3>
		<p>
			Nach der Anmeldung erhalten Sie ein JSON Web Token, das im localStorage
			Ihres Browsers gespeichert wird — nicht in einem Cookie. Es authentisiert Sie
			gegenüber der API. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.
		</p>
		<h3>Lokale Entwürfe</h3>
		<p>
			Nicht gespeicherte Bearbeitungen werden automatisch im localStorage Ihres
			Browsers gespeichert und verlassen Ihr Gerät nicht, solange Sie den Patch
			nicht speichern.
		</p>
		<h3>Captcha</h3>
		<p>
			An- und Abmeldung werden durch ein Captcha geschützt, das wir auf eigener
			Infrastruktur (cap.synth.kitchen) betreiben. Es werden keine Captcha-Daten
			an Dritte übermittelt. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO
			(Missbrauchsschutz).
		</p>
		<h3>Produkt-Analyse</h3>
		<p>
			SynthKitchen erfasst first-party Produkt-Analyse: wann eine Seite
			besucht wird, wann der Editor geöffnet wird, welche Patches angesehen
			werden, ob Speichern eine Anmeldung verlangt, ob ein Patch
			gespeichert oder dupliziert wird sowie die Zuordnung eines Besuchs
			zu einem Konto bei der Anmeldung. Die
			Analyse läuft ausschließlich auf unserem eigenen Server (Hetzner,
			EU). Es gehen keine Daten an Dritte, es gibt kein
			sitenübergreifendes Tracking, kein Profiling und keinen Verkauf von
			Daten. In der Analyse werden keine IP-Adressen gespeichert.
		</p>
		<p>
			Kennung: Eine zufällige, pseudonyme UUID wird in Ihrem Browser unter
			<code>synth.kitchen:visitor</code> gespeichert — im localStorage,
			nicht in einem Cookie. Sie identifiziert kein Personalprofil, aber
			nach deutschem Recht (§ 25 TDDDG) ist auch der Zugriff auf
			pseudonyme Daten ein Zugriff auf Informationen auf Ihrem Endgerät;
			einen Ausnahmetatbestand nach § 25 Abs. 2 TDDDG beanspruchen wir
			deshalb nicht. Statt dessen legen wir die Verarbeitung
			offen und bieten einen Opt-out. Rechtsgrundlage: Art. 6 Abs. 1 lit. f
			DSGVO (berechtigtes Interesse am Verständnis der Produktnutzung);
			Abwägung: die datenschutzfreundliche Ausgestaltung — minimale Daten,
			keine IP-Adressen, EU-Selbsthosting — überwiegt dieses Interesse.
		</p>
		<p>
			Erfasste Ereignisarten: Sitzungsstart, Seitenaufrufe, Editor- und
			Patch-Ansichten, Aufforderung beim Speichern, Speichern,
			Duplizieren und Kontozuordnung bei der Anmeldung.
		</p>
		<p>
			Opt-out: Kontoinhaber können die Analyse auf der Kontoseite mit
			einem Schalter abschalten; die Einstellung ist am Konto gebunden,
			bereits erfasste, dem Konto zugeordnete Ereignisse werden dabei
			gelöscht und die im Browser gespeicherte Kennung durch eine neue
			zufällige UUID ersetzt. Ohne Konto gibt es keinen Opt-out-Schalter —
			auf anonyme Besuche stützt sich die Offenlegung oben; Ihr
			Widerspruchsrecht nach Art. 21 DSGVO bleibt jederzeit bestehen
			(Abschnitt 7).
		</p>
		<h3>Browserspeicher</h3>
		<p>
			Die Anwendung legt in Ihrem Browser folgende Schlüssel ab (sofern
			nicht anders angegeben im localStorage):
		</p>
		<ul>
			<li>
				<code>jwt</code> — Anmelde-Token (Sitzung).
			</li>
			<li>
				<code>synth.kitchen:visitor</code> — pseudonyme
				Analyse-Kennung (siehe oben).
			</li>
			<li>
				<code>synth.kitchen:tracking-optout</code> — Opt-out-Schalter;
				vorhanden nur, solange die Analyse abgestellt ist.
			</li>
			<li>
				<code>synth.kitchen:draft:&lt;patch&gt;</code> — lokale
				Entwürfe.
			</li>
			<li>
				<code>synth.kitchen:session</code> (sessionStorage) — Markierung
				für den erfassten Sitzungsstart.
			</li>
		</ul>
		<h3>Server-Protokollierung</h3>
		<p>
			Der Betrieb gespeichert bis heute keine Zugriffsprotokolle über die für den
			Betrieb technisch erforderlichen Ausnahmen hinaus. Sollte künftig
			Sicherheitsprotokollierung (Zeitstempel, IP-Adresse, angeforderte URL,
			HTTP-Status, Browser-Kennung) zur Abwehr von Missbrauch aktiviert werden,
			geschieht dies auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO; die Einträge
			werden spätestens nach 14 Tagen gelöscht.
		</p>
		<h2>4. Was wir nicht tun</h2>
		<ul>
			<li>
				<strong>Keine Werbung, keine Skripte und Embeds von Dritten.</strong>{' '}
				Keine Werbenetzwerke, keine Analyse-Drittanbieter, keine
				fremden Inhalte. Die einzige Analyse ist die first-party
				Produkt-Analyse aus Abschnitt 3.
			</li>
			<li>
				<strong>Keine Cookies.</strong> Die Site setzt keine Cookies.
				Der Browserspeicher ist auf die in Abschnitt 3 gelisteten
				Schlüssel beschränkt; für die zwingend erforderlichen
				(Anmeldung, Entwürfe) stützen wir uns auf § 25 Abs. 2 TDDDG,
				für die Analyse-Schlüssel erheben wir keinen
				Ausnahme-Anspruch — siehe Abschnitt 3.
			</li>
			<li>
				<strong>Kein Verkauf, keine Weitergabe</strong> von Daten an Dritte zu
				Irgendzweckem.
			</li>
			<li>
				<strong>Keine Passwörter</strong> — wir speichern keine, es gibt in
				unserer Datenbank nichts derartiges, das leaken könnte.
			</li>
		</ul>
		<h2>5. Auftragsverarbeiter und Hosting</h2>
		<ul>
			<li>
				<strong>Hetzner Online GmbH</strong> (Deutschland/Finnland) — Cloud-
				Hosting für Anwendung, Datenbank und Captcha; gesamte Produktiv-
				Infrastruktur in der EU. Art. 28 DSGVO über die Hetzner-Standard-
				bedingungen.
			</li>
			<li>
				<strong>MailerSend</strong> (Litauen, EU) — ausschließlich Übermittlung der
				Anmelde-Codes per E-Mail; Auftragsverarbeiter nach Art. 28 DSGVO.
			</li>
			<li>
				<strong>Ihr Gerät</strong> — localStorage wie oben beschrieben.
			</li>
		</ul>
		<p>
			Zwischen Ihnen und uns (contact@synth.kitchen) läuft E-Mail über übliche
			E-Mail-Infrastruktur; diese Adresse wird über Proton AG (Schweiz)
			zugestellt — das ist die eigene Post des Betreibers, kein Datenfluss der
			Anwendung.
		</p>
		<h2>6. Speicherdauer</h2>
		<p>
			Konto und Inhalte: bis zur Löschung. Die In-App-Löschung des Kontos entfernt
			Konto, Patches und Zustände sofort; einzelne Patches sind separat löschbar.
			Auch eine Löschung per E-Mail ist jederzeit möglich, ohne Begründung.
			Anmelde-Codes: Minuten. Rohereignisse der Produkt-Analyse: spätestens
			nach 12 Monaten, danach aggregiert oder gelöscht. Protokolldaten: wie in
			Abschnitt 3. Wird das Projekt eingestellt, werden personenbezogene Daten
			gelöscht — eine Nachfolgeorganisation gibt es nicht.
		</p>
		<h2>7. Ihre Rechte</h2>
		<p>
			Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16),
			Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18),
			Datenübertragbarkeit (Art. 20 — Patch-Daten sind in der App exportierbar)
			und Widerspruch (Art. 21). Ausübung: In-App-Löschung oder E-Mail an
			contact@synth.kitchen; Antwort binnen eines Monats. Gegen die
			Produkt-Analyse können Sie jederzeit widersprechen (Art. 21 DSGVO);
			Kontoinhaber haben zusätzlich den Opt-out-Schalter auf der Kontoseite
			(Abschnitt 3).
		</p>
		<p>Beschwerde bei einer Aufsichtsbehörde ist möglich, insbesondere:</p>
		<blockquote>
			Berliner Beauftragte für Datenschutz und Informationsfreiheit, Alt-Moabit
			27a, 10557 Berlin
		</blockquote>
		<h2>8. Sicherheit</h2>
		<p>
			Der Verkehr ist durchgängig TLS-verschlüsselt; die Architektur ist
			Passwortlos, in der EU gehostet und ohne Skripte von Dritten. Wir geben
			unser Bestes, erheben aber keinen Anspruch auf Vollkommenheit.
		</p>
		<h2>9. Änderungen</h2>
		<p>
			Geänderte Fassungen werden hier mit neuem Datum veröffentlicht; wesentliche
			Änderungen kündigen wir in der App an.
		</p>
		<p className="legal-stand">Stand: Dezember 2026</p>
	</>
);

const DatenschutzEN: React.FC = () => (
	<>
		<h2>1. Controller</h2>
		<Address />
		<p>
			Email: <a href="mailto:contact@synth.kitchen">contact@synth.kitchen</a>
		</p>
		<h2>2. Scope</h2>
		<p>
			This policy covers the synth.kitchen website and API, including the
			self-operated captcha on cap.synth.kitchen. Other offerings (e.g. ,
			) are described elsewhere.
		</p>
		<h2>3. What we process, why, and on what legal basis</h2>
		<h3>Account</h3>
		<p>
			When you sign up we store your email address. Legal basis: Art.
			6(1)(b) GDPR (performance of the service).
		</p>
		<h3>Passwordless sign-in</h3>
		<p>
			There are no passwords — you receive a short-lived code by email. The code
			is valid for a few minutes and worthless afterwards. Delivery is handled by
			MailerSend (section 5). Legal basis: Art. 6(1)(b) GDPR.
		</p>
		<h3>Your content</h3>
		<p>
			Patches you create are stored server-side: name, URL slug, graph state, and
			any audio samples you upload. <strong>Patches are public by default</strong> —
			your username and the patch are visible to everyone. You can delete any
			patch at any time. Legal basis: Art. 6(1)(b) GDPR.
		</p>
		<h3>Session</h3>
		<p>
			After sign-in you receive a JSON Web Token stored in your browser's
			localStorage — not in a cookie. It authenticates you to the API. Legal
			basis: Art. 6(1)(b) GDPR.
		</p>
		<h3>Local drafts</h3>
		<p>
			Unsaved edits are autosaved in your browser's localStorage and never leave
			your device unless you save the patch.
		</p>
		<h3>Captcha</h3>
		<p>
			Sign-up and sign-in are protected by a captcha operated by us on our own
			infrastructure (cap.synth.kitchen). No captcha data is sent to any third
			party. Legal basis: Art. 6(1)(f) GDPR (abuse protection).
		</p>
		<h3>Product analytics</h3>
		<p>
			SynthKitchen records first-party product analytics: when a page is
			visited, when the editor is opened, which patches are viewed, whether
			saving asks you to sign in, whether a patch is saved or duplicated,
			and the mapping of a visit to an account at sign-up. The analytics
			run solely on our own server (Hetzner, EU). No data goes to third
			parties, there is no cross-site tracking, no profiling, and no sale
			of data. No IP addresses are stored in the analytics.
		</p>
		<p>
			Identifier: a random pseudonymous UUID is stored in your browser under{' '}
			<code>synth.kitchen:visitor</code> — in localStorage, not in a cookie.
			It builds no personal profile, but under German law (§ 25 TDDDG)
			accessing pseudonymous data is still a terminal storage access; we
			claim no exemption for it. Instead we disclose the processing and
			offer an opt-out. Legal basis: Art. 6(1)(f) GDPR (legitimate interest
			in understanding product usage); balancing: the privacy-friendly
			design — minimal data, no IP addresses, EU self-hosting — outweighs
			that interest.
		</p>
		<p>
			Event types recorded: session start, page views, editor and patch
			views, save prompts, saves, duplications, and account mapping at
			sign-up.
		</p>
		<p>
			Opt-out: account holders can switch the analytics off on the account
			page; the setting is bound to the account, events already linked to
			the account are deleted with it, and the identifier stored in the
			browser is replaced with a new random UUID. Without an account
			there is no opt-out switch — anonymous visits rest on the disclosure
			above; your right to object under Art. 21 GDPR remains at all times
			(section 7).
		</p>
		<h3>Browser storage</h3>
		<p>
			The app stores the following keys in your browser (in localStorage
			unless noted otherwise):
		</p>
		<ul>
			<li>
				<code>jwt</code> — sign-in token (session).
			</li>
			<li>
				<code>synth.kitchen:visitor</code> — pseudonymous analytics
				identifier (see above).
			</li>
			<li>
				<code>synth.kitchen:tracking-optout</code> — the opt-out switch;
				present only while the analytics are off.
			</li>
			<li>
				<code>synth.kitchen:draft:&lt;patch&gt;</code> — local drafts.
			</li>
			<li>
				<code>synth.kitchen:session</code> (sessionStorage) — marker for
				the recorded session start.
			</li>
		</ul>
		<h3>Server logs</h3>
		<p>
			The operation keeps no access logs beyond what is technically necessary to
			run the service. Should security logging (timestamp, IP address, requested
			URL, HTTP status, user agent) ever be enabled to fight abuse, it rests on
			Art. 6(1)(f) GDPR and entries are deleted after at most 14 days.
		</p>
		<h2>4. What we do NOT do</h2>
		<ul>
			<li>
				<strong>No advertising, no third-party scripts or embeds.</strong> No
				ad networks, no third-party analytics, no foreign content. The only
				analytics is the first-party product analytics of section 3.
			</li>
			<li>
				<strong>No cookies.</strong> The site sets no cookies. Browser
				storage is limited to the keys listed in section 3; for the
				essential ones (sign-in, drafts) we rely on § 25(2) TDDDG, and
				for the analytics keys we claim no exemption — see section 3.
			</li>
			<li>
				<strong>No sale or sharing</strong> of data with anyone, for any purpose.
			</li>
			<li>
				<strong>No passwords</strong> — we store none; there is nothing of the
				kind in our database to leak.
			</li>
		</ul>
		<h2>5. Processors and hosting</h2>
		<ul>
			<li>
				<strong>Hetzner Online GmbH</strong> (Germany/Finland) — cloud hosting
				for application, database, and captcha; all production infrastructure is
				inside the EU. Art. 28 GDPR via Hetzner's standard terms.
			</li>
			<li>
				<strong>MailerSend</strong> (Lithuania, EU) — transactional delivery of
				sign-in codes only; processor under Art. 28 GDPR.
			</li>
			<li>
				<strong>Your device</strong> — localStorage as described above.
			</li>
		</ul>
		<p>
			Email between you and us (contact@synth.kitchen) travels over standard email
			infrastructure; that address is delivered via Proton AG (Switzerland) — the
			operator's own mail routing, not a data flow of the application.
		</p>
		<h2>6. Retention</h2>
		<p>
			Account and content: until deletion. In-app account deletion removes account,
			patches, and states immediately; individual patches can be deleted
			separately. Deletion by email is possible at any time, no reason needed.
			Sign-in codes: minutes. Raw product-analytics events: at most 12
			months, then aggregated or deleted. Log data: as in section 3. If the
			project is ever shut down, personal data will be deleted — there is no
			successor organisation.
		</p>
		<h2>7. Your rights</h2>
		<p>
			You have the right to access (Art. 15), rectification (Art. 16), erasure
			(Art. 17), restriction (Art. 18), portability (Art. 20 — patch data is
			exportable from the app), and objection (Art. 21). Exercise via in-app
			deletion or email contact@synth.kitchen; we answer within one month.
			You may object to the product analytics at any time (Art. 21 GDPR);
			account holders also have the opt-out switch on the account page
			(section 3).
		</p>
		<p>You may also lodge a complaint with a supervisory authority, in particular:</p>
		<blockquote>
			Berlin Commissioner for Data Protection and Freedom of Information,
			Alt-Moabit 27a, 10557 Berlin, Germany
		</blockquote>
		<h2>8. Security</h2>
		<p>
			Traffic is encrypted end to end (TLS); the stack is passwordless by design,
			hosted in the EU, and free of third-party scripts. We do our best, but
			claim no perfection.
		</p>
		<h2>9. Changes</h2>
		<p>
			Updated versions will be posted here with a new date; material changes will
			be announced in the app.
		</p>
		<p className="legal-stand">As of: December 2026</p>
	</>
);

export const ImpressumRoute: React.FC = () => {
	useTitle('synth.kitchen | Impressum');
	const [lang, setLang] = useState<Lang>('de');
	return (
		<Shell title={lang === 'de' ? 'Impressum' : 'Imprint'} lang={lang} setLang={setLang}>
			{lang === 'de' ? <ImpressumDE /> : <ImpressumEN />}
		</Shell>
	);
};

export const DatenschutzRoute: React.FC = () => {
	useTitle('synth.kitchen | Datenschutz');
	const [lang, setLang] = useState<Lang>('de');
	return (
		<Shell
			title={lang === 'de' ? 'Datenschutzerklärung' : 'Privacy Policy'}
			lang={lang}
			setLang={setLang}
		>
			{lang === 'de' ? <DatenschutzDE /> : <DatenschutzEN />}
		</Shell>
	);
};

export const AboutRoute: React.FC = () => {
	useTitle('synth.kitchen | About');
	return (
		<main>
			<section className="legal">
				<h1>About</h1>
				<div className="legal-body">
					<p>
						<Link to="/datenschutz">Datenschutzerklärung / Privacy Policy</Link>
					</p>
					<p>
						<Link to="/impressum">Impressum / Imprint</Link>
					</p>
				</div>
				<p className="legal-back">
					<Link to="/">synth.kitchen</Link>
				</p>
			</section>
		</main>
	);
};