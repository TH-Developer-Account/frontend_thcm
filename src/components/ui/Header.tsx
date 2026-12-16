// components/layout/Header.tsx
import { NavLink, useLocation } from "react-router-dom";
import UserProfile from "../ui/UserProfile";
// import { ThemeToggle } from "../common/ThemeToggle";
import { useAuth } from "../../context/Auth/useAuth";
import { useGuestAuth } from "../../context/Auth/useGuestAuth";
import logo from "../../assets/thcm-logo/th-brand-logo.png";

function StaffHeaderActions() {
	const { logout, user } = useAuth();
	return (
		<div className="app-header-actions">
			{/* <ThemeToggle /> */}
			<UserProfile onLogOut={logout} user={user} />
		</div>
	);
}

function GuestHeaderActions() {
	const { guest, logout } = useGuestAuth();
	// "guest present" — no profile chip until /guest/me rehydration resolves it
	return (
		<div className="app-header-actions">
			<UserProfile onLogOut={logout} user={guest} />
		</div>
	);
}

function Header() {
	const { pathname } = useLocation();
	const isGuestRoute = pathname.startsWith("/guest");

	return (
		<div className="home-header-content">
			<NavLink
				// Was: to={isGuestRoute ? "/guest/medi-claim/listing" : "/"} (guests now land on the card home)
				to={isGuestRoute ? "/guest/home" : "/"}
				className="home-brand"
				aria-label="Tata Hitachi — go to home"
			>
				<img src={logo} alt="" />
			</NavLink>

			{isGuestRoute ? <GuestHeaderActions /> : <StaffHeaderActions />}
		</div>
	);
}

export default Header;
