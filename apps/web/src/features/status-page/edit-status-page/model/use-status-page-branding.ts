'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { statusPageBrandingSchema } from '@/entities/status-page';
import type { StatusPage, StatusPageBrandingForm } from '@/entities/status-page';
import { fileApi, getErrorMessage, statusPageApi } from '@/shared/api';
import { useStatusPage } from '../../shared/model/use-status-page';
import { useStatusPageCapabilities } from '../../shared/model/use-status-page-capabilities';

const toFormValues = (statusPage: StatusPage): StatusPageBrandingForm => ({
  logoUrl: statusPage.logoUrl ?? '',
  faviconUrl: statusPage.faviconUrl ?? '',
  brandColor: statusPage.brandColor ?? '',
  accentColor: statusPage.accentColor ?? '',
  layout: statusPage.layout,
  defaultTheme: statusPage.defaultTheme,
  themeToggleEnabled: statusPage.themeToggleEnabled,
  customCss: statusPage.customCss ?? '',
  hideBranding: statusPage.hideBranding,
});

export const useStatusPageBranding = (statusPageId: string) => {
  const { statusPage, isLoading, update, isSaving } = useStatusPage(statusPageId);
  const { capabilities } = useStatusPageCapabilities();

  const form = useForm<StatusPageBrandingForm>({
    resolver: zodResolver(statusPageBrandingSchema) as never,
    defaultValues: {
      logoUrl: '',
      faviconUrl: '',
      brandColor: '',
      accentColor: '',
      layout: 'simple',
      defaultTheme: 'system',
      themeToggleEnabled: false,
      customCss: '',
      hideBranding: false,
    },
    values: statusPage ? toFormValues(statusPage) : undefined,
  });

  useEffect(() => {
    if (statusPage) form.reset(toFormValues(statusPage));
  }, [statusPage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Uploads through a presigned URL and writes the resulting public URL onto
   * the form, so the change still goes through the normal save.
   */
  const uploadAsset = async (file: File, variant: 'logo' | 'favicon') => {
    try {
      const { uploadUrl, fileUrl } = await statusPageApi.createAssetUploadUrl(statusPageId, {
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        variant,
      });

      await fileApi.upload(uploadUrl, file);

      form.setValue(variant === 'logo' ? 'logoUrl' : 'faviconUrl', fileUrl, {
        shouldDirty: true,
      });

      toast.success(variant === 'logo' ? 'Logo uploaded' : 'Favicon uploaded');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      // Fields the plan does not include are left out entirely rather than sent
      // as null — a downgraded workspace should not wipe branding it may get
      // back on the next upgrade.
      await update({
        layout: capabilities?.layoutPresets ? values.layout : undefined,
        defaultTheme: values.defaultTheme,
        themeToggleEnabled: capabilities?.themeToggle ? values.themeToggleEnabled : undefined,
        ...(capabilities?.customLogo
          ? { logoUrl: values.logoUrl || null, faviconUrl: values.faviconUrl || null }
          : {}),
        ...(capabilities?.customColors
          ? { brandColor: values.brandColor || null, accentColor: values.accentColor || null }
          : {}),
        ...(capabilities?.customCss ? { customCss: values.customCss || null } : {}),
        ...(capabilities?.hideBranding ? { hideBranding: values.hideBranding } : {}),
      });
      toast.success('Branding saved');
    } catch {
      // Surfaced by the shared mutation's error toast.
    }
  });

  return { form, handleSubmit, isLoading, isSaving, statusPage, capabilities, uploadAsset };
};
