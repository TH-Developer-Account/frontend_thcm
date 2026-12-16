import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { ChevronDown, LogOut, UserRound } from "lucide-react";

import Avatar from "../../components/common/Avatar";
import { useLocation, useNavigate } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import type { Guest } from "../../context/Auth/GuestAuthContext";
import { guestDisplayName } from "../../modules/guest/guestDisplayName";
import type { AuthUser } from "../../common/common.types";

export interface UserProfileProps {
	onLogOut: () => void;
	user?: AuthUser | Guest | null;
}
const UserProfile = ({ user, onLogOut }: UserProfileProps) => {
	const navigate = useNavigate();
	const { pathname } = useLocation();

	const isGuest = pathname === "/guest" || pathname.startsWith("/guest/");

	// Guests: their own name when the session has it, else "Guest User".
	const guestName = isGuest ? guestDisplayName(user as Guest | null) : "";
	const [guestFirst, ...guestRest] = guestName.split(/\s+/).filter(Boolean);

	const firstName = isGuest
		? guestFirst || "Guest"
		: user?.first_name?.trim() || "User";
	const lastName = isGuest
		? guestFirst
			? guestRest.join(" ")
			: "User"
		: user?.last_name?.trim() || "";

	const displayName = lastName ? `${firstName} ${lastName}` : firstName;
	const handleNavigate = () => {
		navigate(isGuest ? "/guest/profile" : "/profile");
	};

	return (
		<div className="flex gap-1 items-center justify-end">
			<NotificationBell />
			<Menu as="div" className="user-menu">
				{/* Name comes from the visible user name. The avatar initials are
				    hidden from assistive tech so they aren't read twice; on mobile
				    the name is visually hidden (still announced) via CSS. */}
				<MenuButton className="user-menu-trigger">
					<span className="user-menu-name">{displayName}</span>

					<span aria-hidden="true" className="contents">
						<Avatar
							firstName={firstName}
							lastName={lastName}
							imageUrl=""
							size="md"
							isTooltip={false}
						/>
					</span>

					<ChevronDown
						aria-hidden="true"
						className="user-menu-chevron"
						size={16}
						strokeWidth={1.75}
					/>
				</MenuButton>

				<MenuItems anchor="bottom end" transition className="user-menu-panel">
					<div className="user-menu-summary">
						<span aria-hidden="true" className="contents">
							<Avatar
								firstName={firstName}
								lastName={lastName}
								imageUrl=""
								size="md"
								isTooltip={false}
							/>
						</span>

						<div className="user-menu-summary-copy">
							<span className="user-menu-summary-name">{displayName}</span>

							<span className="user-menu-summary-label">Signed-in user</span>
						</div>
					</div>

					<div className="user-menu-items">
						{/* Guests too: opens My Profile in the guest portal. */}
						{user && (
							<MenuItem>
								{({ focus }) => (
									<button
										type="button"
										onClick={handleNavigate}
										className={[
											"user-menu-item",
											focus ? "user-menu-item-focus" : "",
										]
											.filter(Boolean)
											.join(" ")}
									>
										<UserRound
											aria-hidden="true"
											size={17}
											strokeWidth={1.75}
										/>

										<span>User profile</span>
									</button>
								)}
							</MenuItem>
						)}
						<MenuItem>
							{({ focus }) => (
								<button
									type="button"
									onClick={onLogOut}
									className={[
										"user-menu-item",
										"user-menu-item-danger",
										focus ? "user-menu-item-focus" : "",
									]
										.filter(Boolean)
										.join(" ")}
								>
									<LogOut aria-hidden="true" size={17} strokeWidth={1.75} />

									<span>Sign out</span>
								</button>
							)}
						</MenuItem>
					</div>
				</MenuItems>
			</Menu>
		</div>
	);
};

export default UserProfile;
