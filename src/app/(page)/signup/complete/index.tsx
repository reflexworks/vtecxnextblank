'use client'

import Link from 'next/link'
import { Box, Grid, Stack, Typography } from '@mui/material'
import constant from '@/constants'

/**
 * 会員登録メール送信完了画面のページ関数
 * @returns HTML
 */
const Main = () => {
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
                <Typography component={'div'}>会員登録メールを送信しました</Typography>
                <Typography>
                  現在は仮登録中です。会員登録メールのリンクをクリックし本登録を完了してください。
                </Typography>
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
