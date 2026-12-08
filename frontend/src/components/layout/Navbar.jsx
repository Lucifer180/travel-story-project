import React from 'react';
import { MdAdminPanelSettings, MdOutlineAutoStories } from 'react-icons/md';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Svgg from '../../assets/svgg.svg';
import { useAuthStore } from '../../store/useAuthStore';
import { useIsAdmin } from '../../store/usePermission';
import { useStoryStore } from '../../store/useStoryStore';
import { useUIStore } from '../../store/useUIStore';
import ProfileInfo from './ProfileInfo';
import SearchBar from './SearchBar';

// showSearch: the story search only works on the dashboard
const Navbar = ({ showSearch = true }) => {
    const isToken = useAuthStore((s) => s.token);
    const userInfo = useAuthStore((s) => s.user);
    const logout = useAuthStore((s) => s.logout);
    const isAdmin = useIsAdmin();
    const searchQuery = useStoryStore((s) => s.searchQuery);
    const filterType = useStoryStore((s) => s.filterType);
    const clearFilters = useStoryStore((s) => s.clearFilters);
    const setProfileOpen = useUIStore((s) => s.setProfileOpen);
    const setSearchOpen = useUIStore((s) => s.setSearchOpen);
    const navigate = useNavigate();
    const onAdminPage = useLocation().pathname.startsWith('/admin');

    const onLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <div className='bg-white flex items-center justify-between gap-4 px-6 py-2 drop-shadow sticky top-0 z-10'>
            <Link to='/dashboard'><img src={Svgg} alt="Travel Story Logo" className='h-9'/></Link>
            {isToken && (
                <>
                    {showSearch ? (
                        <SearchBar
                            value={filterType === "search" ? searchQuery : ""}
                            onOpen={() => setSearchOpen(true)}
                            onClearSearch={clearFilters}
                        />
                    ) : <div className='flex-1'/>}
                    <div className='flex items-center gap-4'>
                        {isAdmin && (
                            onAdminPage ? (
                                <Link to='/dashboard' className='btn-small py-2'>
                                    <MdOutlineAutoStories className='text-lg'/> MY STORIES
                                </Link>
                            ) : (
                                <Link to='/admin' className='btn-small py-2' title='Manage users and permissions'>
                                    <MdAdminPanelSettings className='text-lg'/> ADMIN
                                </Link>
                            )
                        )}
                        <ProfileInfo userInfo={userInfo} onLogout={onLogout} onProfileClick={onAdminPage ? undefined : () => setProfileOpen(true)} />
                    </div>
                </>
            )}
        </div>
    );
}

export default Navbar;
