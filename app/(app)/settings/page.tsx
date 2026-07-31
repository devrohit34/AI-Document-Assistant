'use client';

import * as React from 'react';
import { Loader2, Save, User, Mail, Shield, Database } from 'lucide-react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';

export default function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { toast } = useToast();
  const [name, setName] = React.useState(profile?.name ?? '');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (profile?.name) setName(profile.name);
  }, [profile]);

  const saveProfile = async () => {
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ name }).eq('id', user?.id);
    setSaving(false);
    if (error) {
      toast({ title: 'Save failed', description: error.message, variant: 'destructive' });
      return;
    }
    await refreshProfile();
    toast({ title: 'Profile updated' });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application preferences.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><User className="h-5 w-5" /> Profile</CardTitle>
          <CardDescription>Update your display name and account details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Display name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="email" value={user?.email ?? ''} disabled className="pl-9 bg-muted/50" />
            </div>
            <p className="text-xs text-muted-foreground">Email cannot be changed here.</p>
          </div>
          <Button onClick={saveProfile} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? 'Saving...' : 'Save changes'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5" /> Security</CardTitle>
          <CardDescription>Your data is protected with row-level security.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>Every document, chunk, conversation, and message is scoped to your account. No other user can access your data.</p>
          <Separator />
          <Button variant="outline" onClick={() => signOut()}>Sign out of all sessions</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Database className="h-5 w-5" /> Data &amp; storage</CardTitle>
          <CardDescription>Document processing and storage details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <div className="flex justify-between"><span>Supported formats</span><span className="font-medium text-foreground">PDF, DOCX, TXT, MD, CSV</span></div>
          <div className="flex justify-between"><span>Max file size</span><span className="font-medium text-foreground">20 MB</span></div>
          <div className="flex justify-between"><span>Embedding model</span><span className="font-medium text-foreground">text-embedding-3-small</span></div>
          <div className="flex justify-between"><span>Vector dimensions</span><span className="font-medium text-foreground">1536</span></div>
          <div className="flex justify-between"><span>Storage backend</span><span className="font-medium text-foreground">Supabase Storage</span></div>
        </CardContent>
      </Card>
    </div>
  );
}
