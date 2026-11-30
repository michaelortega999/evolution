CREATE POLICY "Vision images: owner reads" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'vision-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Vision images: owner uploads" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vision-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Vision images: owner updates" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'vision-images' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'vision-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Vision images: owner deletes" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'vision-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);