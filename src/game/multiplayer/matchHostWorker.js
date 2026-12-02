import { MatchHost } from './matchHost.js';

const authority = new MatchHost(message => self.postMessage(message));
if (new URL(self.location.href).searchParams.has('test')) {
    const {enableHostDebug} = await import('./matchHostDebug.js');
    enableHostDebug(authority);
    self.matchAuthority = authority;
}
self.onmessage = ({data}) => authority.receive(data);
self.postMessage({type:'listening'});
