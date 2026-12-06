import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCircleIcon,
  PencilSquareIcon,
  EyeIcon,
  CheckBadgeIcon,
  BuildingOfficeIcon,
  Bars3Icon,
  ExclamationTriangleIcon,
  ChartBarIcon,
} from '@heroicons/react/24/outline';
import Sidebar from '../components/Sidebar';
import DeletionConfirmation from '../components/DeletionConfirmation';
import PostEditModal from '../components/PostEditModal';
import Polling from '../components/Polling';
import MediaViewer from '../components/MediaViewer';
import SEO from '../components/SEO';
import OrgVerificationModal from '../components/dashboard/employee/OrgVerificationModal';
import EmployeeOverviewSection from '../components/dashboard/employee/EmployeeOverviewSection';
import EmployeePostComposer from '../components/dashboard/employee/EmployeePostComposer';
import EmployeeFeedSection from '../components/dashboard/employee/EmployeeFeedSection';
import useTheme from '../hooks/useTheme';
import { useEmployeeDashboard } from '../hooks/useEmployeeDashboard';
import type { HeroIconComponent } from '../types/dashboard';

interface EmployeeNavItem {
  name: string;
  icon: HeroIconComponent;
  action: () => void;
  current: boolean;
  disabled?: boolean;
}

const EmployeeDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [theme, toggleTheme] = useTheme();
  const d = useEmployeeDashboard();

  const displayEmail = d.employeeEmail || localStorage.getItem('email') || '';

  const openCreatePost = () => {
    if (d.isEmailVerified) d.setViewMode('create');
    else d.setShowOrgAccessModal(true);
  };

  const openPolls = () => {
    if (d.isEmailVerified) d.setViewMode('polls');
    else d.setShowOrgAccessModal(true);
  };

  const openVerifyDetails = () => navigate('/employee/verify');

  const navItems: EmployeeNavItem[] = [
    { name: 'Create Post', icon: PencilSquareIcon, action: openCreatePost, current: d.viewMode === 'create', disabled: !d.isEmailVerified },
    { name: 'View Posts', icon: EyeIcon, action: () => { void d.openViewPosts(); }, current: d.viewMode === 'view', disabled: !d.isEmailVerified },
    { name: 'Polls', icon: ChartBarIcon, action: openPolls, current: d.viewMode === 'polls', disabled: !d.isEmailVerified },
    { name: 'Verify Details', icon: CheckBadgeIcon, action: openVerifyDetails, current: false },
  ];

  const renderContent = () => {
    switch (d.viewMode) {
      case 'create':
        return (
          <EmployeePostComposer
            initialPostType={d.composerPostType}
            onPostTypeChange={d.setComposerPostType}
            onSubmit={d.handleCreatePost}
            onCancel={() => d.setViewMode('dashboard')}
            isSubmitting={d.loading.create}
          />
        );

      case 'view':
        return (
          <EmployeeFeedSection
            posts={d.paginatedPosts}
            totalFilteredCount={d.filteredPostsCount}
            filters={d.filters}
            onFiltersChange={d.handleFiltersChange}
            onResetFilters={d.resetFilters}
            regions={d.regions}
            departments={d.departments}
            isLoading={d.loading.posts}
            error={d.error}
            currentPage={d.currentPage}
            totalPages={d.totalPages}
            onPageChange={d.setCurrentPage}
            onRefresh={() => { void d.fetchPosts(); }}
            onEditPost={d.handlePostEdit}
            onDeletePost={d.requestDeletePost}
            onOpenMedia={d.openMedia}
            onReactionUpdate={d.handleReactionUpdate}
            onCommentAdded={d.handleCommentAdded}
            onCommentUpdated={d.handleCommentUpdated}
            onCommentDeleted={d.handleCommentDeleted}
          />
        );

      case 'polls':
        return <Polling userRole="employee" orgId={d.organizationId} onBack={() => d.setViewMode('dashboard')} />;

      default:
        return (
          <EmployeeOverviewSection
            organizationName={d.organizationName}
            isEmailVerified={d.isEmailVerified}
            isLoadingPosts={d.loading.posts}
            onCreatePost={openCreatePost}
            onViewPosts={() => { void d.openViewPosts(); }}
            onOpenPolls={openPolls}
            onVerifyDetails={openVerifyDetails}
          />
        );
    }
  };

  return (
    <div
      className={`flex h-screen ${theme === 'dark' ? 'dark' : ''} font-sans antialiased`}
      itemScope
      itemType="http://schema.org/WebApplication"
    >
      <SEO
        title="Employee Dashboard | VoiceBox"
        description="Access your VoiceBox employee dashboard to submit feedback, view posts, and engage with your workplace community."
        noindex
      />

      <OrgVerificationModal
        isOpen={d.showOrgAccessModal}
        onClose={() => d.setShowOrgAccessModal(false)}
      />

      <Sidebar
        isMobileSidebarOpen={d.isMobileSidebarOpen}
        setIsMobileSidebarOpen={d.setIsMobileSidebarOpen}
        sidebarNavItems={navItems}
        logo={BuildingOfficeIcon}
        title="VoiceBox"
        userEmail={displayEmail || null}
        theme={theme}
        toggleTheme={toggleTheme}
        onLogout={d.logout}
        viewMode={d.viewMode}
        isAdmin={false}
        additionalHeaderContent={
          !d.isEmailVerified ? (
            <div className="fixed top-14 left-0 right-0 z-20">
              <div className="bg-yellow-50 dark:bg-yellow-900/30 border-l-4 border-yellow-400 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-yellow-700 dark:text-yellow-300">{d.organizationName}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : null
        }
      />

      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-slate-950">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between px-6 shadow-sm z-10 flex-shrink-0">
          <div className="flex items-center">
            <button
              type="button"
              className="mr-2 p-2 rounded-md text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 md:hidden focus:outline-none focus:ring-2 focus:ring-blue-500"
              onClick={() => d.setIsMobileSidebarOpen(!d.isMobileSidebarOpen)}
              aria-label="Toggle menu"
            >
              <Bars3Icon className="h-6 w-6" aria-hidden="true" />
            </button>
            {d.viewMode === 'create' || d.viewMode === 'view' ? (
              <button
                type="button"
                onClick={() => d.setViewMode('dashboard')}
                aria-label="Back to Dashboard"
                className="flex items-center text-gray-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
                </svg>
                <span>Back to Dashboard</span>
              </button>
            ) : (
              <h1 className="text-lg font-semibold text-gray-800 dark:text-slate-100">Employee Dashboard</h1>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <UserCircleIcon className="h-8 w-8 text-gray-400 dark:text-slate-500" aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300 truncate max-w-[200px]" title={displayEmail}>
                {displayEmail}
              </span>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">{renderContent()}</main>
      </div>

      {d.viewingMedia.isOpen && d.viewingMedia.url && d.viewingMedia.type && (
        <MediaViewer mediaUrl={d.viewingMedia.url} mediaType={d.viewingMedia.type} onClose={d.closeMedia} />
      )}

      <DeletionConfirmation
        isOpen={d.showDeletePostDialog}
        onClose={d.cancelDeletePost}
        title="Delete Post"
        itemType="post"
        itemPreview={d.postToDelete?.content}
        isDeleting={d.isDeletingPost}
        onConfirm={d.confirmDeletePost}
        confirmButtonText={d.isDeletingPost ? 'Deleting...' : 'Delete'}
      />

      <PostEditModal
        isOpen={d.showEditPostModal}
        onClose={d.closeEditModal}
        post={d.postToEdit}
        onPostUpdated={d.handlePostUpdated}
      />
    </div>
  );
};

export default EmployeeDashboard;
