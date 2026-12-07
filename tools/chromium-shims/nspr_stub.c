/* NSPR stubs — see build-shims.sh. */
#include <stdint.h>
#include <stddef.h>
#include <time.h>
static int g_err = 0;
void PR_Init(void *a, int b, int c) { (void)a; (void)b; (void)c; }
int64_t PR_Now(void) { struct timespec ts; clock_gettime(CLOCK_REALTIME, &ts); return (int64_t)ts.tv_sec * 1000000 + ts.tv_nsec / 1000; }
int PR_GetError(void) { return g_err; }
int PR_GetOSError(void) { return 0; }
int PR_GetErrorTextLength(void) { return 0; }
int PR_GetErrorText(char *buf) { if (buf) buf[0] = 0; return 0; }
