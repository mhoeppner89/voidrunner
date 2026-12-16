"""Serve the checkout for local play and browser probes.

`python3 -m http.server` keeps a listen backlog of five connections. A tier III
combat scene requests hundreds of modules and assets at once, so the extra
connections were refused: the page stayed blank or reported that the game could
not start. This server is the same static server with a deep backlog.

Usage: python3 tools/maintenance/serve.py [port] [--bind ADDRESS]
"""
import argparse
import functools
import http.server
import os

parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
parser.add_argument('port', nargs='?', type=int, default=4192)
parser.add_argument('--bind', default='127.0.0.1')
args = parser.parse_args()
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


print(f'Serving {root} at http://{args.bind}:{args.port}/game.html', flush=True)
Server((args.bind, args.port), functools.partial(Handler, directory=root)).serve_forever()
