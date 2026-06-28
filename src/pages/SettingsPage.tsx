import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { platform } from '@/services/platform'
import { Settings, Database, Smartphone, Monitor, Wifi, WifiOff, Shield, Heart, CheckCircle2, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRequestHealthPermissions, useSyncHealthToDB, useDatabaseCounts, useCleanDuplicates, useDeleteAllData } from '@/hooks/useDB'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { healthConnect } from '@/services/health-connect'

export default function SettingsPage() {
  const qc = useQueryClient()
  const requestPermissions = useRequestHealthPermissions()
  const syncHealth = useSyncHealthToDB()
  const cleanDuplicates = useCleanDuplicates()
  const deleteAll = useDeleteAllData()
  const { data: dbCounts, isLoading: isCountsLoading } = useDatabaseCounts()

  // Temporary status banners
  const [justSynced, setJustSynced] = useState(false)
  const [justCleaned, setJustCleaned] = useState(false)
  const [justDeleted, setJustDeleted] = useState(false)

  const { data: hasPermissions } = useQuery({
    queryKey: ['health', 'permissions'],
    queryFn: () => healthConnect.checkPermissions(),
    enabled: platform.native,
  })

  // Unique days synced to Neon DB
  const dbHrDays = dbCounts?.heartRates ?? 0
  const dbStepsDays = dbCounts?.steps ?? 0
  const dbSleepDays = dbCounts?.sleep ?? 0
  const dbWorkoutsDays = dbCounts?.workouts ?? 0

  const hasAnyData = dbHrDays > 0 || dbStepsDays > 0 || dbSleepDays > 0 || dbWorkoutsDays > 0

  function handleConnect() {
    requestPermissions.mutate(undefined, {
      onSuccess: (granted) => {
        qc.invalidateQueries({ queryKey: ['health', 'permissions'] })
        if (granted) {
          syncHealth.mutate(undefined, {
            onSuccess: () => {
              qc.invalidateQueries({ queryKey: ['db', 'counts'] })
              qc.invalidateQueries({ queryKey: ['health'] })
              setJustSynced(true)
              setTimeout(() => setJustSynced(false), 4000)
            }
          })
        }
      },
    })
  }

  function handleForceSync() {
    syncHealth.mutate(undefined, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ['db', 'counts'] })
        qc.invalidateQueries({ queryKey: ['dashboard'] })
        qc.invalidateQueries({ queryKey: ['health'] })
        setJustSynced(true)
        setTimeout(() => setJustSynced(false), 4000)
      }
    })
  }

  function handleCleanDuplicates() {
    cleanDuplicates.mutate(undefined, {
      onSuccess: () => {
        setJustCleaned(true)
        setTimeout(() => setJustCleaned(false), 4000)
      }
    })
  }

  function handleDeleteAll() {
    if (!confirm('Удалить ВСЕ данные из базы? Это действие нельзя отменить.')) return
    deleteAll.mutate(undefined, {
      onSuccess: () => {
        setJustDeleted(true)
        setTimeout(() => setJustDeleted(false), 4000)
      }
    })
  }

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold flex items-center gap-2">
        <Settings className="h-6 w-6 text-muted-foreground" /> Настройки
      </h2>

      {/* Platform */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Платформа</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {platform.native ? <Smartphone className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
              <span className="text-sm">Устройство</span>
            </div>
            <span className="text-sm text-muted-foreground capitalize">{platform.platform}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {platform.online ? <Wifi className="h-4 w-4 text-green-500" /> : <WifiOff className="h-4 w-4 text-red-500" />}
              <span className="text-sm">Подключение</span>
            </div>
            <span className="text-sm text-muted-foreground">
              {platform.online ? 'Онлайн' : 'Офлайн'}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Health Connect */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Подключения</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Google Health Connect */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Heart className="h-4 w-4 text-red-400" />
              <div>
                <p className="text-sm">Google Health Connect</p>
                <p className="text-xs text-muted-foreground">
                  {platform.native ? 'Пульс, шаги, сон, тренировки' : 'Доступно только на телефоне'}
                </p>
              </div>
            </div>
            {platform.native ? (
              hasPermissions ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-xs text-emerald-400 font-bold">Подключено</span>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleConnect}
                  disabled={requestPermissions.isPending || syncHealth.isPending}
                >
                  {requestPermissions.isPending || syncHealth.isPending ? 'Подключение...' : 'Подключить'}
                </Button>
              )
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )}
          </div>

          {/* Sync section */}
          {platform.native && hasPermissions && (
            <div className="pt-2 border-t border-border space-y-4 animate-fade-in">
              <div className="flex justify-between items-center">
                <span className="text-xs font-mono font-semibold text-muted-foreground uppercase">Данные в базе</span>
                
                {syncHealth.isPending || cleanDuplicates.isPending || deleteAll.isPending ? (
                  <div className="flex items-center gap-1 text-[10px] text-accent animate-pulse font-mono font-bold">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>{syncHealth.isPending ? 'Синхронизация...' : deleteAll.isPending ? 'Удаление...' : 'Очистка...'}</span>
                  </div>
                ) : justSynced ? (
                  <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono font-bold animate-fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Синхронизировано!</span>
                  </div>
                ) : justCleaned ? (
                  <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono font-bold animate-fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Дубликаты очищены!</span>
                  </div>
                ) : justDeleted ? (
                  <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono font-bold animate-fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Все данные удалены!</span>
                  </div>
                ) : null}
              </div>

              {isCountsLoading ? (
                <p className="text-center py-4 text-xs text-muted-foreground animate-pulse font-mono">Загрузка...</p>
              ) : (
                <div className="space-y-2.5 bg-background/40 border border-border p-3.5 rounded-xl text-xs font-mono">
                  
                  <div className="flex justify-between leading-none text-[11px]">
                    <span className="text-muted-foreground">Пульс (ЧСС)</span>
                    <span className="text-foreground font-bold">{dbHrDays} {dbHrDays === 0 ? '—' : getDayWord(dbHrDays)}</span>
                  </div>

                  <div className="flex justify-between leading-none text-[11px]">
                    <span className="text-muted-foreground">Шаги</span>
                    <span className="text-foreground font-bold">{dbStepsDays} {dbStepsDays === 0 ? '—' : getDayWord(dbStepsDays)}</span>
                  </div>

                  <div className="flex justify-between leading-none text-[11px]">
                    <span className="text-muted-foreground">Сон</span>
                    <span className="text-foreground font-bold">{dbSleepDays} {dbSleepDays === 0 ? '—' : getDayWord(dbSleepDays)}</span>
                  </div>

                  <div className="flex justify-between leading-none text-[11px]">
                    <span className="text-muted-foreground">Тренировки</span>
                    <span className="text-foreground font-bold">{dbWorkoutsDays} {dbWorkoutsDays === 0 ? '—' : getDayWord(dbWorkoutsDays)}</span>
                  </div>

                  {!hasAnyData && !syncHealth.isPending && (
                    <p className="text-center text-[10px] text-muted-foreground pt-1">Нет данных. Нажмите «Синк» чтобы загрузить из Health Connect</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleForceSync}
                  disabled={syncHealth.isPending || cleanDuplicates.isPending || deleteAll.isPending}
                  className="flex items-center justify-center gap-1.5 text-[11px] font-bold py-2 border-accent/20 hover:border-accent/40 active:scale-95 transition-all text-[#22D3C3]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncHealth.isPending ? 'animate-spin' : ''}`} />
                  <span>Синк</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCleanDuplicates}
                  disabled={syncHealth.isPending || cleanDuplicates.isPending || deleteAll.isPending}
                  className="flex items-center justify-center gap-1.5 text-[11px] font-bold py-2 border-destructive/20 hover:border-destructive/40 active:scale-95 transition-all text-[#FF5C72]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Дубли</span>
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDeleteAll}
                  disabled={syncHealth.isPending || cleanDuplicates.isPending || deleteAll.isPending}
                  className="flex items-center justify-center gap-1.5 text-[11px] font-bold py-2 border-destructive/20 hover:border-destructive/40 active:scale-95 transition-all text-[#FF3040]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Удалить всё</span>
                </Button>
              </div>
            </div>
          )}

          {/* Neon DB Connection */}
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <div className="flex items-center gap-3">
              <Database className="h-4 w-4 text-cyan-400" />
              <div>
                <p className="text-sm">Neon Postgres</p>
                <p className="text-xs text-muted-foreground">Синхронизация БД</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <div className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-xs text-muted-foreground">Подключено</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Privacy */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground">Конфиденциальность</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Shield className="h-4 w-4 text-green-400" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              Данные хранятся локально и синхронизируются через шифрованное соединение с Neon Postgres.
              ИИ-анализ отправляет только агрегированную сводку.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* App info */}
      <Card>
        <CardContent className="py-4 text-center">
          <p className="text-xs text-muted-foreground">NeuralBeat v0.1.0</p>
          <p className="text-[10px] text-muted-foreground mt-1">
            React + Capacitor + Neon + Health Connect
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

/** Склонение слова "день" */
function getDayWord(n: number): string {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs >= 11 && abs <= 19) return 'дней'
  if (last === 1) return 'день'
  if (last >= 2 && last <= 4) return 'дня'
  return 'дней'
}
