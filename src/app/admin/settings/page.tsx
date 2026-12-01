"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Palette, Check, UserCog } from "lucide-react";
import { useCurrentUser } from "@/components/user-context";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { useThemeColor } from "@/components/theme-color-provider";
import { THEME_COLOR_PRESETS } from "@/lib/theme-colors";

export default function AdminSettingsPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const toast = useToast();
  const { colorKey, setColorKey } = useThemeColor();

  const [displayName, setDisplayName] = useState(user.profile?.displayName ?? "");
  const [bio, setBio] = useState(user.profile?.bio ?? "");
  const [saving, setSaving] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, bio }),
      });
      if (!res.ok) throw new Error();
      toast.success("Impostazioni aggiornate");
      router.refresh();
    } catch {
      toast.error("Errore durante il salvataggio");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Impostazioni</h1>
        <p className="text-sm text-muted-foreground">Gestisci la tua utenza amministrativa e l&apos;aspetto dell&apos;app.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette size={16} /> Aspetto
          </CardTitle>
          <CardDescription>Scegli il tema chiaro/scuro e il colore principale dell&apos;app.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Tema chiaro / scuro</p>
              <p className="text-xs text-muted-foreground">Segue le impostazioni del dispositivo se non scelto.</p>
            </div>
            <ThemeToggle />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Colore principale</p>
            <div className="flex flex-wrap gap-2.5">
              {THEME_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  aria-label={preset.label}
                  title={preset.label}
                  onClick={() => setColorKey(preset.key)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border-2 transition"
                  style={{
                    backgroundColor: preset.swatch,
                    borderColor: colorKey === preset.key ? "var(--foreground)" : "transparent",
                  }}
                >
                  {colorKey === preset.key && <Check size={16} color="#ffffff" />}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog size={16} /> La tua utenza
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <Label htmlFor="displayName">Nome visualizzato</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={bio ?? ""}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Note interne, facoltative..."
              />
            </div>
            <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Email: <span className="font-medium text-foreground">{user.email}</span> · Ruolo:{" "}
              <span className="font-medium text-foreground">Amministratore</span>
            </div>
            <Button type="submit" loading={saving}>
              <Save size={15} /> Salva modifiche
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
