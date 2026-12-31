'use client';

import { useSelectedFileRef } from '@/shared/lib/hooks/use-selected-file-ref';

interface UseWorkspaceLogoUploadOptions {
  onUpload: (file: File) => Promise<unknown>;
  isPending: boolean;
}

const useWorkspaceLogoUpload = ({ onUpload, isPending }: UseWorkspaceLogoUploadOptions) => {
  const logoFile = useSelectedFileRef();

  const selectFile = () => {
    logoFile.inputRef.current?.click();
  };

  /** Resolves `true` when there was nothing to upload or the upload succeeded. */
  const uploadSelected = async (): Promise<boolean> => {
    const file = logoFile.getFile();
    if (!file) {
      return true;
    }

    try {
      await onUpload(file);
      logoFile.clear();
      return true;
    } catch {
      // Mutation hook handles toast errors.
      return false;
    }
  };

  return {
    inputRef: logoFile.inputRef,
    onFileChange: logoFile.onFileChange,
    hasFile: logoFile.hasFile,
    fileName: logoFile.fileName,
    selectFile,
    uploadSelected,
    isSubmitting: isPending,
  };
};

export { useWorkspaceLogoUpload };
