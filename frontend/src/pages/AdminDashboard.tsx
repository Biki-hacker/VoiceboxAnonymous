import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BuildingOffice2Icon, CreditCardIcon, PlusIcon, ArrowLeftOnRectangleIcon,
  UserCircleIcon, UserGroupIcon, PencilSquareIcon, ExclamationCircleIcon,
  Cog8ToothIcon, Bars3Icon, ChartBarIcon,
} from '@heroicons/react/24/outline';
import Sidebar from '../components/Sidebar';
import PostCreation from '../components/PostCreation';
import Polling from '../components/Polling';
import useTheme from '../hooks/useTheme';
import { useAdminDashboard } from '../hooks/useAdminDashboard';
import AdminDashboardEmptyStates from '../components/dashboard/admin/AdminDashboardEmptyStates';
import AdminOrganizationSection from '../components/dashboard/admin/AdminOrganizationSection';
import AdminAnalyticsCharts from '../components/dashboard/admin/AdminAnalyticsCharts';
import AdminFeedSection from '../components/dashboard/admin/AdminFeedSection';
import AdminDashboardModals from '../components/dashboard/admin/AdminDashboardModals';
import type {
  AdminViewMode, AdminViewingMediaState, MemberEmailPoolMode, PostCreationSubmitData,
} from '../components/dashboard/admin/adminApiHelpers';
import type { DashboardPost, HeroIconComponent } from '../types/dashboard';
import type { OrganizationItem } from '../types/models';

interface AdminNavItem {
  name: string;
  icon: HeroIconComponent;
  action: () => void;
  current: boolean;
}

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [theme, toggleTheme] = useTheme();
  const {
    userData, organizations, selectedOrg, stats, posts, loading, error,
    coAdminOrgs, loadingCoAdminOrgs, pinningPostId, isDeletingPost, isPosting, isUpdatingEmails,
    clearModalError, selectOrganization, refreshSelectedOrgPosts,
    createOrganization, deleteOrganization, updateVerificationFields, updateMemberEmails,
    fetchCoAdminOrganizations, createPost, deletePost, togglePinPost,
    handlePostUpdated, handleReactionUpdate, handleCommentAdded, handleCommentUpdated, handleCommentDeleted, handleLogout,
  } = useAdminDashboard();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<AdminViewMode>('dashboard');
  const [viewingMedia, setViewingMedia] = useState<AdminViewingMediaState>({ isOpen: false, url: '', type: 'image' });
  const [isAddOrgModalOpen, setIsAddOrgModalOpen] = useState<boolean>(false);
  const [newOrgName, setNewOrgName] = useState<string>('');
  const [isEditParamsModalOpen, setIsEditParamsModalOpen] = useState<boolean>(false);
  const [verificationParamsInput, setVerificationParamsInput] = useState<string>('');
  const [isManageOrgModalOpen, setIsManageOrgModalOpen] = useState<boolean>(false);
  const [orgToDelete, setOrgToDelete] = useState<OrganizationItem | null>(null);
  const [isDeleteConfirmModalOpen, setIsDeleteConfirmModalOpen] = useState<boolean>(false);
  const [deleteOrgNameConfirm, setDeleteOrgNameConfirm] = useState<string>('');
  const [deletePasswordConfirm, setDeletePasswordConfirm] = useState<string>('');
  const [emailModalMode, setEmailModalMode] = useState<MemberEmailPoolMode>('employee');
  const [isEmailModalOpen, setIsEmailModalOpen] = useState<boolean>(false);
  const [emailsInput, setEmailsInput] = useState<string>('');
  const employeeEmailsButtonRef = useRef<HTMLButtonElement | null>(null);
  const adminEmailsButtonRef = useRef<HTMLButtonElement | null>(null);
  const [isCoAdminOrgsModalOpen, setIsCoAdminOrgsModalOpen] = useState<boolean>(false);
  const [selectedCoAdminOrg, setSelectedCoAdminOrg] = useState<OrganizationItem | null>(null);
  const [showNoOrgsModal, setShowNoOrgsModal] = useState<boolean>(false);
  const [showDeletePostDialog, setShowDeletePostDialog] = useState<boolean>(false);
  const [postToDelete, setPostToDelete] = useState<DashboardPost | null>(null);
  const [showEditPostModal, setShowEditPostModal] = useState<boolean>(false);
  const [postToEdit, setPostToEdit] = useState<DashboardPost | null>(null);

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Voicebox Anonymous - Admin Dashboard',
    description: 'Admin dashboard for managing organizations, posts, and user feedback on Voicebox Anonymous platform.',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: window.location.href,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };

  const handleOpenAddOrgModal = (): void => {
    setNewOrgName('');
    clearModalError();
    setIsAddOrgModalOpen(true);
  };

  const handleOpenEmailsModal = (mode: MemberEmailPoolMode, e: React.MouseEvent<HTMLButtonElement>): void => {
    e.currentTarget.blur();
    if (!selectedOrg) return;
    const pool = mode === 'employee' ? selectedOrg.employeeEmails : selectedOrg.coAdminEmails;
    setEmailsInput((pool || []).map((item) => item.email).join(', '));
    setEmailModalMode(mode);
    clearModalError();
    setIsEmailModalOpen(true);
  };

  const initiateDeleteOrganization = (org: OrganizationItem): void => {
    setOrgToDelete(org);
    setDeleteOrgNameConfirm('');
    setDeletePasswordConfirm('');
    clearModalError();
    setIsManageOrgModalOpen(false);
    setIsDeleteConfirmModalOpen(true);
  };

  const handleCreatePostSubmit = async (postData: PostCreationSubmitData) => {
    const result = await createPost(postData);
    if (result.success) setViewMode('dashboard');
    return result;
  };

  const sidebarNavItems: AdminNavItem[] = [
    { name: 'Create Post', icon: PencilSquareIcon, action: () => (organizations.length === 0 ? setShowNoOrgsModal(true) : setViewMode('createPost')), current: viewMode === 'createPost' },
    { name: 'Add Organization', icon: PlusIcon, action: handleOpenAddOrgModal, current: isAddOrgModalOpen },
    { name: 'Manage Orgs', icon: Cog8ToothIcon, action: () => { clearModalError(); setIsManageOrgModalOpen(true); }, current: isManageOrgModalOpen },
    { name: 'Subscriptions', icon: CreditCardIcon, action: () => navigate('/subscriptions'), current: window.location.pathname === '/subscriptions' },
    { name: 'Co-admin Orgs', icon: UserGroupIcon, action: () => { setIsCoAdminOrgsModalOpen(true); void fetchCoAdminOrganizations(); }, current: isCoAdminOrgsModalOpen },
    { name: 'Polls', icon: ChartBarIcon, action: () => (organizations.length === 0 ? setShowNoOrgsModal(true) : setViewMode('polls')), current: viewMode === 'polls' },
  ];

  return (
    <>
      <title>Admin Dashboard | Voicebox Anonymous</title>
      <meta name="description" content="Admin dashboard for managing Voicebox Anonymous platform. Monitor and manage organizations, posts, and user feedback." />
      <meta name="robots" content="noindex, nofollow" />
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>

      <div className={`flex h-screen overflow-hidden ${theme === 'dark' ? 'dark' : ''} font-sans antialiased`}>
        <Sidebar
          isMobileSidebarOpen={isMobileSidebarOpen} setIsMobileSidebarOpen={setIsMobileSidebarOpen}
          sidebarNavItems={sidebarNavItems} logo={BuildingOffice2Icon} title="Admin"
          userEmail={userData?.email} theme={theme} toggleTheme={toggleTheme}
          onLogout={handleLogout} viewMode={viewMode} isAdmin={true}
        />

        <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-slate-950">
          <header className="h-16 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between px-4 sm:px-6 shadow-sm z-10 flex-shrink-0">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Open sidebar"
                className="md:hidden mr-3 -ml-1 p-2 rounded-md text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <Bars3Icon className="h-6 w-6" aria-hidden="true" />
              </button>
              {viewMode === 'createPost' ? (
                <button
                  type="button"
                  onClick={() => setViewMode('dashboard')}
                  className="flex items-center text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  <ArrowLeftOnRectangleIcon className="h-5 w-5 mr-2" aria-hidden="true" />
                  <h1 className="text-lg font-semibold text-gray-800 dark:text-slate-100 truncate">Back to Dashboard</h1>
                </button>
              ) : (
                <h1 className="text-lg font-semibold text-gray-800 dark:text-slate-100 truncate">Admin Dashboard</h1>
              )}
            </div>
            <div className="flex items-center space-x-3">
              <UserCircleIcon className="h-7 w-7 text-gray-400 dark:text-slate-500" aria-hidden="true" />
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300 hidden sm:block">{userData?.email}</span>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 custom-scrollbar">
            {viewMode === 'polls' ? (
              <Polling userRole="admin" orgId={selectedOrg?._id} onBack={() => setViewMode('dashboard')} />
            ) : viewMode === 'createPost' && selectedOrg ? (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-2xl mx-auto">
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-4 sm:p-6">
                  <PostCreation
                    onSend={handleCreatePostSubmit}
                    placeholder="Share your thoughts..."
                    buttonText={isPosting ? 'Posting...' : 'Create Post'}
                    isSubmitting={isPosting}
                    className={`bg-transparent dark:bg-transparent p-0 transition-all duration-200 ${isPosting ? 'cursor-not-allowed' : 'hover:opacity-90'}`}
                    showHeader={false}
                    showRegionDepartment={true}
                    postTypes={['feedback', 'complaint', 'suggestion', 'public']}
                  />
                </div>
              </motion.div>
            ) : (
              <>
                {error.page && !loading.orgDetails && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-6 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700/50 text-red-800 dark:text-red-300 px-4 py-3 rounded-lg text-sm flex items-center">
                    <ExclamationCircleIcon className="h-5 w-5 mr-2 flex-shrink-0" aria-hidden="true" />
                    {error.page}
                  </motion.div>
                )}
                <AnimatePresence mode="wait">
                  {loading.orgList && organizations.length === 0 && !selectedOrg ? (
                    <AdminDashboardEmptyStates variant="loading" onOpenAddOrgModal={handleOpenAddOrgModal} />
                  ) : !selectedOrg && organizations.length === 0 && !loading.orgList ? (
                    <AdminDashboardEmptyStates variant="no-orgs" onOpenAddOrgModal={handleOpenAddOrgModal} />
                  ) : !selectedOrg && organizations.length > 0 && !loading.orgList ? (
                    <AdminDashboardEmptyStates variant="select-org" onOpenAddOrgModal={handleOpenAddOrgModal} />
                  ) : selectedOrg ? (
                    <motion.div key={selectedOrg._id} className="space-y-6 md:space-y-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <AdminOrganizationSection
                        selectedOrg={selectedOrg}
                        employeeEmailsButtonRef={employeeEmailsButtonRef}
                        adminEmailsButtonRef={adminEmailsButtonRef}
                        onOpenEmployeeEmailsModal={(e) => handleOpenEmailsModal('employee', e)}
                        onOpenCoAdminEmailsModal={(e) => handleOpenEmailsModal('co-admin', e)}
                        onOpenEditParamsModal={() => {
                          setVerificationParamsInput((selectedOrg.verificationFields || []).join(', '));
                          clearModalError();
                          setIsEditParamsModalOpen(true);
                        }}
                      />
                      <AdminAnalyticsCharts stats={stats} loading={loading.orgDetails} theme={theme} />
                      <AdminFeedSection
                        posts={posts} selectedOrg={selectedOrg} loading={loading.orgDetails}
                        pinningPostId={pinningPostId} deletingPostId={postToDelete?._id ?? null} isDeletingPost={isDeletingPost}
                        onRefresh={() => void refreshSelectedOrgPosts()}
                        onEditPost={(post) => { setPostToEdit(post); setShowEditPostModal(true); }}
                        onTogglePinPost={(post) => void togglePinPost(post)}
                        onDeletePost={(post) => { setPostToDelete(post); setShowDeletePostDialog(true); }}
                        onOpenMedia={(url, type) => setViewingMedia({ isOpen: true, url, type })}
                        onReactionUpdate={handleReactionUpdate} onCommentAdded={handleCommentAdded}
                        onCommentUpdated={handleCommentUpdated} onCommentDeleted={handleCommentDeleted}
                      />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </>
            )}
          </main>
        </div>
      </div>

      <AdminDashboardModals
        organizations={organizations} selectedOrg={selectedOrg} loading={loading} error={error}
        coAdminOrgs={coAdminOrgs} loadingCoAdminOrgs={loadingCoAdminOrgs}
        isUpdatingEmails={isUpdatingEmails} isDeletingPost={isDeletingPost}
        isCoAdminOrgsModalOpen={isCoAdminOrgsModalOpen} selectedCoAdminOrg={selectedCoAdminOrg}
        onCloseCoAdminOrgsModal={() => { setIsCoAdminOrgsModalOpen(false); setSelectedCoAdminOrg(null); }}
        onSelectCoAdminOrg={setSelectedCoAdminOrg} onNavigateToPricing={() => navigate('/pricing')}
        showNoOrgsModal={showNoOrgsModal} onCloseNoOrgsModal={() => setShowNoOrgsModal(false)}
        onOpenAddOrgFromNoOrgs={handleOpenAddOrgModal}
        viewingMedia={viewingMedia} onCloseMediaViewer={() => setViewingMedia((prev) => ({ ...prev, isOpen: false }))}
        isAddOrgModalOpen={isAddOrgModalOpen} newOrgName={newOrgName} onNewOrgNameChange={setNewOrgName}
        onCloseAddOrgModal={() => setIsAddOrgModalOpen(false)}
        onConfirmAddOrg={() => void createOrganization(newOrgName).then((ok) => { if (ok) setIsAddOrgModalOpen(false); })}
        isEditParamsModalOpen={isEditParamsModalOpen} verificationParamsInput={verificationParamsInput}
        onVerificationParamsChange={setVerificationParamsInput} onCloseEditParamsModal={() => setIsEditParamsModalOpen(false)}
        onConfirmEditParams={() => {
          const fields = verificationParamsInput.split(',').map((f) => f.trim()).filter(Boolean);
          void updateVerificationFields(fields).then((ok) => { if (ok) setIsEditParamsModalOpen(false); });
        }}
        isEmailModalOpen={isEmailModalOpen} emailModalMode={emailModalMode} emailsInput={emailsInput}
        onEmailsInputChange={setEmailsInput}
        emailTriggerButtonRef={emailModalMode === 'employee' ? employeeEmailsButtonRef : adminEmailsButtonRef}
        onCloseEmailModal={() => setIsEmailModalOpen(false)}
        onSaveEmailsModal={() => void updateMemberEmails(emailModalMode, emailsInput).then((ok) => { if (ok) setIsEmailModalOpen(false); })}
        showDeletePostDialog={showDeletePostDialog} postToDelete={postToDelete}
        onCloseDeletePostDialog={() => { setShowDeletePostDialog(false); setPostToDelete(null); }}
        onConfirmDeletePost={async () => {
          if (postToDelete && (await deletePost(postToDelete._id))) {
            setShowDeletePostDialog(false);
            setPostToDelete(null);
          }
        }}
        showEditPostModal={showEditPostModal} postToEdit={postToEdit}
        onCloseEditPostModal={() => { setShowEditPostModal(false); setPostToEdit(null); }}
        onPostUpdated={(updated) => { handlePostUpdated(updated); setShowEditPostModal(false); setPostToEdit(null); }}
        isManageOrgModalOpen={isManageOrgModalOpen} onCloseManageOrgModal={() => setIsManageOrgModalOpen(false)}
        onSelectOrg={(org) => void selectOrganization(org)} onInitiateDeleteOrg={initiateDeleteOrganization}
        orgToDelete={orgToDelete} isDeleteConfirmModalOpen={isDeleteConfirmModalOpen}
        deleteOrgNameConfirm={deleteOrgNameConfirm} deletePasswordConfirm={deletePasswordConfirm}
        onDeleteNameChange={setDeleteOrgNameConfirm} onDeletePasswordChange={setDeletePasswordConfirm}
        onCloseDeleteConfirm={() => { setIsDeleteConfirmModalOpen(false); setOrgToDelete(null); }}
        onConfirmDeleteOrg={() => {
          if (!orgToDelete) return;
          void deleteOrganization(orgToDelete, deleteOrgNameConfirm, deletePasswordConfirm).then((ok) => {
            setDeletePasswordConfirm('');
            if (ok) { setIsDeleteConfirmModalOpen(false); setOrgToDelete(null); }
          });
        }}
      />
    </>
  );
};

export default AdminDashboard;
