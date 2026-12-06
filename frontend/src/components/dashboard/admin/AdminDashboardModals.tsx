import React from 'react';
import DeletionConfirmation from '../../DeletionConfirmation';
import PostEditModal from '../../PostEditModal';
import MediaViewer from '../../MediaViewer';
import CreateOrgModal from './CreateOrgModal';
import VerificationParamsModal from './VerificationParamsModal';
import ManageMemberEmailsModal from './ManageMemberEmailsModal';
import ManageOrgsModal from './ManageOrgsModal';
import CoAdminOrgsModal from './CoAdminOrgsModal';
import type {
  AdminErrorState,
  AdminLoadingState,
  AdminViewingMediaState,
  MemberEmailPoolMode,
} from './adminApiHelpers';
import type { DashboardPost } from '../../../types/dashboard';
import type { OrganizationItem, PostDto } from '../../../types/models';

export interface AdminDashboardModalsProps {
  organizations: OrganizationItem[];
  selectedOrg: OrganizationItem | null;
  loading: AdminLoadingState;
  error: AdminErrorState;
  coAdminOrgs: OrganizationItem[];
  loadingCoAdminOrgs: boolean;
  isUpdatingEmails: boolean;
  isDeletingPost: boolean;

  isCoAdminOrgsModalOpen: boolean;
  selectedCoAdminOrg: OrganizationItem | null;
  onCloseCoAdminOrgsModal: () => void;
  onSelectCoAdminOrg: (org: OrganizationItem | null) => void;
  onNavigateToPricing: () => void;

  showNoOrgsModal: boolean;
  onCloseNoOrgsModal: () => void;
  onOpenAddOrgFromNoOrgs: () => void;

  viewingMedia: AdminViewingMediaState;
  onCloseMediaViewer: () => void;

  isAddOrgModalOpen: boolean;
  newOrgName: string;
  onNewOrgNameChange: (value: string) => void;
  onCloseAddOrgModal: () => void;
  onConfirmAddOrg: () => void;

  isEditParamsModalOpen: boolean;
  verificationParamsInput: string;
  onVerificationParamsChange: (value: string) => void;
  onCloseEditParamsModal: () => void;
  onConfirmEditParams: () => void;

  isEmailModalOpen: boolean;
  emailModalMode: MemberEmailPoolMode;
  emailsInput: string;
  onEmailsInputChange: (value: string) => void;
  emailTriggerButtonRef: React.RefObject<HTMLButtonElement | null>;
  onCloseEmailModal: () => void;
  onSaveEmailsModal: () => void;

  showDeletePostDialog: boolean;
  postToDelete: DashboardPost | null;
  onCloseDeletePostDialog: () => void;
  onConfirmDeletePost: () => Promise<void>;

  showEditPostModal: boolean;
  postToEdit: DashboardPost | null;
  onCloseEditPostModal: () => void;
  onPostUpdated: (updated: PostDto) => void;

  isManageOrgModalOpen: boolean;
  onCloseManageOrgModal: () => void;
  onSelectOrg: (org: OrganizationItem) => void;
  onInitiateDeleteOrg: (org: OrganizationItem) => void;

  orgToDelete: OrganizationItem | null;
  isDeleteConfirmModalOpen: boolean;
  deleteOrgNameConfirm: string;
  deletePasswordConfirm: string;
  onDeleteNameChange: (value: string) => void;
  onDeletePasswordChange: (value: string) => void;
  onCloseDeleteConfirm: () => void;
  onConfirmDeleteOrg: () => void;
}

const AdminDashboardModals: React.FC<AdminDashboardModalsProps> = ({
  organizations, selectedOrg, loading, error, coAdminOrgs, loadingCoAdminOrgs, isUpdatingEmails, isDeletingPost,
  isCoAdminOrgsModalOpen, selectedCoAdminOrg, onCloseCoAdminOrgsModal, onSelectCoAdminOrg, onNavigateToPricing,
  showNoOrgsModal, onCloseNoOrgsModal, onOpenAddOrgFromNoOrgs,
  viewingMedia, onCloseMediaViewer,
  isAddOrgModalOpen, newOrgName, onNewOrgNameChange, onCloseAddOrgModal, onConfirmAddOrg,
  isEditParamsModalOpen, verificationParamsInput, onVerificationParamsChange, onCloseEditParamsModal, onConfirmEditParams,
  isEmailModalOpen, emailModalMode, emailsInput, onEmailsInputChange, emailTriggerButtonRef, onCloseEmailModal, onSaveEmailsModal,
  showDeletePostDialog, postToDelete, onCloseDeletePostDialog, onConfirmDeletePost,
  showEditPostModal, postToEdit, onCloseEditPostModal, onPostUpdated,
  isManageOrgModalOpen, onCloseManageOrgModal, onSelectOrg, onInitiateDeleteOrg,
  orgToDelete, isDeleteConfirmModalOpen, deleteOrgNameConfirm, deletePasswordConfirm,
  onDeleteNameChange, onDeletePasswordChange, onCloseDeleteConfirm, onConfirmDeleteOrg,
}) => (
  <>
    <CoAdminOrgsModal
      isOpen={isCoAdminOrgsModalOpen}
      loading={loadingCoAdminOrgs}
      error={error.coAdminOrgs}
      coAdminOrgs={coAdminOrgs}
      selectedCoAdminOrg={selectedCoAdminOrg}
      onClose={onCloseCoAdminOrgsModal}
      onSelectCoAdminOrg={onSelectCoAdminOrg}
      onNavigateToPricing={onNavigateToPricing}
      showNoOrgsModal={showNoOrgsModal}
      onCloseNoOrgsModal={onCloseNoOrgsModal}
      onOpenAddOrgFromNoOrgs={onOpenAddOrgFromNoOrgs}
    />

    {viewingMedia.isOpen && (
      <MediaViewer
        mediaUrl={viewingMedia.url}
        mediaType={viewingMedia.type}
        onClose={onCloseMediaViewer}
      />
    )}

    <CreateOrgModal
      isOpen={isAddOrgModalOpen}
      orgName={newOrgName}
      onOrgNameChange={onNewOrgNameChange}
      isSubmitting={loading.modal}
      error={error.modal}
      onClose={onCloseAddOrgModal}
      onSubmit={onConfirmAddOrg}
    />

    <VerificationParamsModal
      isOpen={isEditParamsModalOpen}
      orgName={selectedOrg?.name || ''}
      value={verificationParamsInput}
      onChange={onVerificationParamsChange}
      isSubmitting={loading.modal}
      error={error.modal}
      onClose={onCloseEditParamsModal}
      onSave={onConfirmEditParams}
    />

    <ManageMemberEmailsModal
      isOpen={isEmailModalOpen}
      mode={emailModalMode}
      value={emailsInput}
      onChange={onEmailsInputChange}
      isSubmitting={isUpdatingEmails}
      error={error.modal}
      triggerButtonRef={emailTriggerButtonRef}
      onClose={onCloseEmailModal}
      onSave={onSaveEmailsModal}
    />

    <DeletionConfirmation
      isOpen={showDeletePostDialog}
      onClose={onCloseDeletePostDialog}
      title="Delete Post"
      itemType="post"
      itemPreview={postToDelete?.content}
      isDeleting={isDeletingPost}
      onConfirm={onConfirmDeletePost}
      confirmButtonText="Delete"
      cancelButtonText="Cancel"
    />

    <PostEditModal
      isOpen={showEditPostModal}
      onClose={onCloseEditPostModal}
      post={postToEdit}
      onPostUpdated={onPostUpdated}
    />

    <ManageOrgsModal
      isManageOpen={isManageOrgModalOpen}
      isLoadingOrgs={loading.orgList}
      organizations={organizations}
      selectedOrg={selectedOrg}
      deleteOrgLoading={loading.deleteOrg}
      onCloseManage={onCloseManageOrgModal}
      onSelectOrg={onSelectOrg}
      onInitiateDelete={onInitiateDeleteOrg}
      orgToDelete={orgToDelete}
      isDeleteConfirmOpen={isDeleteConfirmModalOpen}
      deleteOrgNameConfirm={deleteOrgNameConfirm}
      deletePasswordConfirm={deletePasswordConfirm}
      deleteError={error.modal}
      onDeleteNameChange={onDeleteNameChange}
      onDeletePasswordChange={onDeletePasswordChange}
      onCloseDeleteConfirm={onCloseDeleteConfirm}
      onConfirmDelete={onConfirmDeleteOrg}
    />
  </>
);

export default AdminDashboardModals;
