'use client'

import Link from 'next/link'
import { Box, CircularProgress, Grid, Stack, Typography } from '@mui/material'
import React from 'react'
import constant from '@/constants'
import { loginWithRxid } from './fetcher'
import { useSearchParams } from 'next/navigation'

/**
 * 会員登録メール送信完了画面のページ関数
 * @returns HTML
 */
const Main = () => {
  const searchParams = useSearchParams()
  const rxid: string = searchParams.get('_RXID') ?? ''

  const [loading, setLoading] = React.useState(!!rxid)
  const [error, setError] = React.useState<boolean>(!rxid)
  React.useEffect(() => {
    if (rxid) {
      loginWithRxid(rxid)
        .then((res: string | undefined) => {
          setError(!res)
        })
        .catch((e) => {
          console.error('[signup-completion] loginWithRxid failed.', e)
          setError(true)
        })
        .finally(() => {
          setLoading(false)
        })
    }
  }, [rxid])

  return (
    <>
      <div style={{ marginTop: '100px' }}>
        <Grid container spacing={4} sx={{ justifyContent: 'center' }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h5" gutterBottom component={'div'}>
                  {constant.app_name}
                </Typography>
              </Box>

              <Box sx={{ textAlign: 'center' }}>
                {loading && (
                  <Box sx={{ textAlign: 'center' }}>
                    <CircularProgress />
                    <Typography component={'div'} sx={{ top: 5 }}>
                      本登録処理中
                    </Typography>
                  </Box>
                )}
                {!loading && !error && (
                  <>
                    <Typography component={'div'} color="success">
                      本登録が完了しました。
                    </Typography>
                  </>
                )}
                {!loading && error && (
                  <>
                    <Typography component={'div'} color="error">
                      本登録に失敗しました。
                    </Typography>
                    <Typography
                      component={'div'}
                      variant="caption"
                      sx={{
                        marginTop: 2,
                        marginBottom: 5
                      }}
                    >
                      もう一度アカウント登録をやり直してください。すでに登録が完了している場合は、ログインしてください。
                    </Typography>
                    <Link href={'/signup'}>
                      <Typography variant="caption">アカウント登録を行う</Typography>
                    </Link>
                  </>
                )}
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Link href={'/login'}>
                  <Typography variant="caption">ログイン画面に戻る</Typography>
                </Link>
              </Box>
            </Stack>
          </Grid>
        </Grid>
      </div>
    </>
  )
}

export default Main
