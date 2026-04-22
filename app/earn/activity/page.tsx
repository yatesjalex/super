import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export default function MyActivityPage() {
  return (
    <Box
      component="main"
      sx={{
        maxWidth: 720,
        mx: 'auto',
        px: 3,
        py: { xs: 4, sm: 6 },
      }}
    >
      <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
        My Activity
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        Scaffold placeholder. Buckets, cards, and freshness land in later slots.
      </Typography>
    </Box>
  );
}
