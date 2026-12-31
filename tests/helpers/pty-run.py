# Run a command in a pseudo-terminal and print what it wrote. When the output contains the text given
# in PTY_ANSWER_AT, send PTY_ANSWER (escape by default) once. Used by tests that need what a person at
# a terminal sees: node has no pty of its own. Python 3 standard library only.
# PTY_STEPS is a JSON list of [text, answer] for a longer conversation: each one waits for its text,
# written after the previous answer.
import json, os, pty, select, signal, sys, time
answer_at = os.environ.get('PTY_ANSWER_AT', '').encode()
answer = os.environ.get('PTY_ANSWER', '\x1b').encode()
steps = [(t.encode(), a.encode()) for t, a in json.loads(os.environ.get('PTY_STEPS', '[]'))]
if not steps and answer_at:
    steps = [(answer_at, answer)]
pid, fd = pty.fork()
if pid == 0:
    os.execvp(sys.argv[1], sys.argv[1:])
out, seen, start = b'', 0, time.time()
while True:
    # A program waiting for a key it never gets would block the read for ever: stop it and show what it said.
    if not select.select([fd], [], [], max(0, 60 - (time.time() - start)))[0]:
        os.kill(pid, signal.SIGKILL)
        break
    try:
        data = os.read(fd, 65536)
    except OSError:
        break
    if not data:
        break
    out += data
    if steps and steps[0][0] in out[seen:]:
        seen, answer = len(out), steps.pop(0)[1]
        try:
            time.sleep(0.3)
            os.write(fd, answer)
        except OSError:
            break
try:
    os.waitpid(pid, 0)
except OSError:
    pass
sys.stdout.write(out.decode('utf8', 'replace'))
