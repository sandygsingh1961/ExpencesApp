import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => { cleanup(); localStorage.clear(); });

// jsdom has no layout: these browser calls are not needed by the tests
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
