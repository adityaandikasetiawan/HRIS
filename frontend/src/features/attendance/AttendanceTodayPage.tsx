import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/app/auth-context';
import { apiRequest, ApiError } from '@/lib/api-client';
import { cn, formatDateDMY } from '@/lib/utils';
import type { AttendanceRecord, AttendanceTodayContext, WorkMode } from '@/types/api';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '@/components/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

const WORK_MODE_OPTIONS: Array<{ label: string; value: WorkMode }> = [
  { label: 'WFO', value: 'WFO' },
  { label: 'WFH', value: 'WFH' },
  { label: 'Field', value: 'FIELD' },
];

export function AttendanceTodayPage() {
  const { hasPermission } = useAuth();
  const { notifySuccess, notifyError } = useToast();
  const queryClient = useQueryClient();

  const canCreate = hasPermission('attendance.create');

  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const [workMode, setWorkMode] = useState<WorkMode>('WFO');
  const [notes, setNotes] = useState('');
  const [distanceM, setDistanceM] = useState<number>(35);
  const [locationLabel, setLocationLabel] = useState('HQ Jakarta · Lobby Utama');
  const [photoName, setPhotoName] = useState('');
  const [lastPunchError, setLastPunchError] = useState<string | null>(null);

  const todayQuery = useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: async () => (await apiRequest<AttendanceTodayContext>('/attendance/today')).data,
  });

  const clockInMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendanceRecord>('/attendance/clock-in', {
        method: 'POST',
        body: {
          work_mode: workMode,
          notes,
          source: 'WEB_PWA',
          distance_m: workMode === 'WFO' ? distanceM : null,
          location_label: locationLabel,
          photo_name: photoName || null,
        },
      }),
    onSuccess: (res) => {
      setLastPunchError(null);
      notifySuccess(
        'Absen masuk tercatat',
        `Masuk pukul ${res.data.clock_in} (${res.data.work_mode})`
      );
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Gagal mencatat absen masuk.';
      setLastPunchError(msg);
      notifyError('Absen masuk ditolak', msg);
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'today'] });
    },
  });

  const clockOutMutation = useMutation({
    mutationFn: async () =>
      apiRequest<AttendanceRecord>('/attendance/clock-out', {
        method: 'POST',
        body: {
          notes,
          source: 'WEB_PWA',
          distance_m: workMode === 'WFO' ? distanceM : null,
          photo_name: photoName || null,
        },
      }),
    onSuccess: (res) => {
      setLastPunchError(null);
      notifySuccess(
        'Absen pulang tercatat',
        `Pulang pukul ${res.data.clock_out} (${res.data.work_hours ?? 0} jam kerja)`
      );
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Gagal mencatat absen pulang.';
      setLastPunchError(msg);
      notifyError('Absen pulang ditolak', msg);
    },
  });

  if (todayQuery.isLoading) {
    return <LoadingState label="Memuat status absensi hari ini..." />;
  }

  if (todayQuery.isError) {
    return <ErrorState onRetry={() => void todayQuery.refetch()} />;
  }

  const ctx = todayQuery.data;
  if (!ctx) {
    return (
      <EmptyState
        title="Data absensi hari ini tidak tersedia"
        description="Akun Anda belum terhubung dengan jadwal shift aktif."
      />
    );
  }

  const rec = ctx.record;
  const isOutOfGeofence =
    ctx.policy.geofence_enabled &&
    workMode === 'WFO' &&
    distanceM > ctx.policy.geofence_radius_meters;

  const currentStageLabel = !rec?.clock_in
    ? 'Belum Masuk'
    : !rec.clock_out
      ? 'Sudah Masuk · Sedang Bekerja'
      : 'Sudah Pulang · Selesai';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Absen Hari Ini"
        description="Pencatatan jam masuk & pulang (Web/PWA) dengan validasi shift aktif, geofence, dan anti-duplikasi."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/attendance/my-recap">
                <CalendarCheck className="h-4 w-4" />
                Rekap Saya
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/attendance/corrections">
                <FileCheck2 className="h-4 w-4" />
                Koreksi Kehadiran
              </Link>
            </Button>
          </>
        }
      />

      {ctx.is_period_locked ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Periode kehadiran bulan ini telah dikunci (BL-09-05).</p>
            <p className="text-xs text-amber-800">
              Setiap pengajuan koreksi untuk tanggal di periode terkunci akan dicatat sebagai
              penyesuaian periode berikutnya (BRL-03).
            </p>
          </div>
        </div>
      ) : null}

      {ctx.pending_correction ? (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-sm text-blue-900"
        >
          <div className="flex items-start gap-2.5">
            <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <p className="font-semibold">Koreksi kehadiran hari ini menunggu persetujuan</p>
              <p className="text-xs text-blue-800">
                Usulan: {ctx.pending_correction.requested_clock_in ?? '--:--'} →{' '}
                {ctx.pending_correction.requested_clock_out ?? '--:--'} · Nilai asli tetap tersimpan
                hingga disetujui (BL-09-04).
              </p>
            </div>
          </div>
          <Button size="sm" variant="outline" asChild>
            <Link to="/attendance/corrections">Lihat Status</Link>
          </Button>
        </div>
      ) : null}

      {lastPunchError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Pencatatan Ditolak</p>
            <p className="text-xs">{lastPunchError}</p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Clock className="h-5 w-5 text-blue-600" />
                  <span className="font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {liveTime}
                  </span>
                </CardTitle>
                <CardDescription className="mt-1">
                  {formatDateDMY(ctx.date)} · Shift Aktif:{' '}
                  <span className="font-semibold text-slate-700">
                    {ctx.active_shift.shift_name} ({ctx.active_shift.start_time}–
                    {ctx.active_shift.end_time})
                  </span>{' '}
                  · Toleransi {ctx.active_shift.grace_period_minutes} mnt (BL-09-02)
                </CardDescription>
              </div>
              <Badge
                variant={
                  !rec?.clock_in ? 'secondary' : !rec.clock_out ? 'info' : 'success'
                }
              >
                {currentStageLabel}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <p className="text-xs font-medium text-slate-500">Jam Masuk</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {rec?.clock_in ?? '--:--'}
                </p>
                {rec?.late_minutes ? (
                  <p className="mt-1 text-xs font-medium text-amber-700">
                    Terlambat {rec.late_minutes} menit
                  </p>
                ) : rec?.clock_in ? (
                  <p className="mt-1 text-xs font-medium text-emerald-700">Tepat waktu</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">Menunggu clock in</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <p className="text-xs font-medium text-slate-500">Jam Pulang</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {rec?.clock_out ?? '--:--'}
                </p>
                {rec?.early_leave_minutes ? (
                  <p className="mt-1 text-xs font-medium text-amber-700">
                    Pulang awal {rec.early_leave_minutes} menit
                  </p>
                ) : rec?.clock_out ? (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    Total {rec.work_hours ?? 0} jam
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">Belum clock out</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <p className="text-xs font-medium text-slate-500">Status Geofence</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <MapPin
                    className={cn(
                      'h-4 w-4',
                      isOutOfGeofence ? 'text-rose-600' : 'text-emerald-600'
                    )}
                  />
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      isOutOfGeofence ? 'text-rose-700' : 'text-emerald-700'
                    )}
                  >
                    {workMode !== 'WFO'
                      ? `${workMode} (Non-Geofence)`
                      : isOutOfGeofence
                        ? `Di Luar Radius (${distanceM}m)`
                        : `Dalam Radius (${distanceM}m)`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Batas: {ctx.policy.geofence_radius_meters}m · Mode:{' '}
                  {ctx.policy.geofence_enforcement === 'REJECT' ? 'Tolak' : 'Tandai'} (BL-09-03)
                </p>
              </div>
            </div>

            {canCreate && !rec?.clock_out ? (
              <div className="space-y-4 rounded-xl border border-slate-200 p-4">
                {!rec?.clock_in ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Mode Kerja
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                      {WORK_MODE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setWorkMode(opt.value)}
                          className={cn(
                            'rounded-md px-3 py-1 text-xs font-semibold transition-all',
                            workMode === opt.value
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="today-location"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Lokasi / Titik GPS
                    </label>
                    <Input
                      id="today-location"
                      value={locationLabel}
                      onChange={(e) => setLocationLabel(e.target.value)}
                      placeholder="Lokasi saat ini..."
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="today-distance"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Jarak ke Kantor (meter)
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="today-distance"
                        type="number"
                        min={0}
                        value={distanceM}
                        onChange={(e) => setDistanceM(Number(e.target.value) || 0)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDistanceM(distanceM > ctx.policy.geofence_radius_meters ? 35 : 320)}
                      >
                        {distanceM > ctx.policy.geofence_radius_meters ? 'Ke Dalam' : 'Uji Luar'}
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="today-photo"
                      className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Foto Selfie / Bukti (Opsional)
                    </label>
                    <Input
                      id="today-photo"
                      value={photoName}
                      onChange={(e) => setPhotoName(e.target.value)}
                      placeholder="contoh: selfie-masuk.jpg"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="today-notes"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Catatan
                    </label>
                    <Input
                      id="today-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Catatan singkat (opsional)..."
                    />
                  </div>
                </div>

                {isOutOfGeofence ? (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      Lokasi {distanceM}m melebihi radius {ctx.policy.geofence_radius_meters}m.
                      {ctx.policy.geofence_enforcement === 'REJECT'
                        ? ' Absen akan ditolak oleh sistem.'
                        : ' Absen akan tetap dicatat dengan tanda OUT_OF_RADIUS.'}
                    </span>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  {!rec?.clock_in ? (
                    <Button
                      type="button"
                      disabled={clockInMutation.isPending}
                      onClick={() => clockInMutation.mutate()}
                    >
                      <LogIn className="h-4 w-4" />
                      {clockInMutation.isPending ? 'Mencatat...' : 'Clock In Sekarang'}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={clockOutMutation.isPending}
                      onClick={() => clockOutMutation.mutate()}
                    >
                      <LogOut className="h-4 w-4" />
                      {clockOutMutation.isPending ? 'Mencatat...' : 'Clock Out Sekarang'}
                    </Button>
                  )}
                </div>
              </div>
            ) : rec?.clock_out ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Shift hari ini selesai ({rec.work_hours ?? 0} jam tercatat).
                </div>
                <StatusBadge status={rec.status} />
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                Mode baca saja — akun Anda tidak memiliki izin pencatatan absensi (`attendance.create`).
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base">Log Percobaan Hari Ini</CardTitle>
            <CardDescription>
              Jendela anti-duplikasi: {ctx.policy.duplicate_window_minutes} menit (BL-09-01).
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {ctx.recent_punches.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Belum ada percobaan absen hari ini.
              </p>
            ) : (
              <div className="space-y-3">
                {ctx.recent_punches.map((punch) => (
                  <div
                    key={punch.id}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {punch.type === 'CLOCK_IN' ? 'Clock In' : 'Clock Out'} · {punch.source}
                      </span>
                      <Badge
                        variant={
                          punch.status === 'ACCEPTED'
                            ? 'success'
                            : punch.status === 'REJECTED_DUPLICATE'
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {punch.status === 'ACCEPTED'
                          ? 'Diterima'
                          : punch.status === 'REJECTED_DUPLICATE'
                            ? 'Duplikat'
                            : 'Di Luar Radius'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-slate-600">{punch.message}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      {punch.punched_at.slice(11, 19)}
                      {punch.distance_m !== null ? ` · ${punch.distance_m}m` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AttendanceTodayPage;
