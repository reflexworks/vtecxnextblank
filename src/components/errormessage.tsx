import { Typography } from '@mui/material'

/**
 * フォームのエラーメッセージ
 * @param message メッセージ。空の場合は何も表示しない
 */
const ErrorMessage = ({ message }: { message?: string }) => {
  if (!message) return null
  return (
    <Typography color="error" variant="body2" role="alert">
      {message}
    </Typography>
  )
}

export default ErrorMessage
