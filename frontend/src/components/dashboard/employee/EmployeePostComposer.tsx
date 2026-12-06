import React from 'react';
import { motion } from 'framer-motion';
import PostCreation, { type PostCreationData } from '../../PostCreation';
import type { DashboardPost } from '../../../types/dashboard';
import type { PostType } from '../../../types/models';

export interface EmployeePostComposerProps {
  initialPostType: Exclude<PostType, 'poll'>;
  onPostTypeChange: (type: string) => void;
  onSubmit: (postData: PostCreationData) => Promise<DashboardPost | undefined>;
  onCancel: () => void;
  isSubmitting: boolean;
}

const EmployeePostComposer: React.FC<EmployeePostComposerProps> = ({
  initialPostType,
  onPostTypeChange,
  onSubmit,
  onCancel,
  isSubmitting,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="w-full max-w-2xl mx-auto"
  >
    <PostCreation
      onSend={onSubmit}
      onCancel={onCancel}
      showRegionDepartment={true}
      initialRegion=""
      initialDepartment=""
      postTypes={['feedback', 'complaint', 'suggestion', 'public']}
      initialPostType={initialPostType}
      onPostTypeChange={onPostTypeChange}
      className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg"
      buttonText={isSubmitting ? 'Posting...' : 'Post'}
      disabled={isSubmitting}
    />
  </motion.div>
);

export default EmployeePostComposer;
