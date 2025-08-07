// Show the plugin UI
figma.showUI(__html__, { width: 300, height: 200 });

// Listen for messages from the UI
figma.ui.onmessage = async (msg) => {
  if (msg.type === 'refresh-text-boxes') {
    try {
      const page = figma.currentPage;
      let refreshedCount = 0;
      const preserveStyles = msg.preserveStyles || false;
      
      // Function to recursively find all text nodes
      function findTextNodes(node) {
        let textNodes = [];
        
        if (node.type === 'TEXT') {
          textNodes.push(node);
        }
        
        // Check if node has children and recurse
        if ('children' in node) {
          for (const child of node.children) {
            textNodes = textNodes.concat(findTextNodes(child));
          }
        }
        
        return textNodes;
      }
      
      // Get all text nodes on the current page
      const allTextNodes = findTextNodes(page);
      
      // Refresh each text node
      for (const textNode of allTextNodes) {
        try {
          // Load the font first (required before modifying text properties)
          await figma.loadFontAsync(textNode.fontName);
          
          if (preserveStyles) {
            // Slower method that preserves inline styles
            // Use text layout properties that force refresh without changing content
            try {
              // Method 1: Temporarily change text constraints (width/height behavior)
              const originalResize = textNode.textAutoResize;
              if (originalResize === 'NONE') {
                // For fixed-size text boxes, temporarily change constraints
                const originalConstraints = textNode.constraints;
                textNode.constraints = {
                  horizontal: originalConstraints.horizontal === 'LEFT' ? 'CENTER' : 'LEFT',
                  vertical: originalConstraints.vertical
                };
                textNode.constraints = originalConstraints;
              } else {
                // For auto-resize text, temporarily set a max width constraint
                const originalWidth = textNode.width;
                textNode.resize(originalWidth + 1, textNode.height);
                textNode.resize(originalWidth, textNode.height);
              }
              
              // Method 2: Temporarily change text alignment to force re-layout
              const originalAlign = textNode.textAlignHorizontal;
              textNode.textAlignHorizontal = originalAlign === 'LEFT' ? 'CENTER' : 'LEFT';
              textNode.textAlignHorizontal = originalAlign;
              
            } catch (error) {
              console.warn('Could not preserve styles with layout refresh, using text modification:', error);
              // Fallback to simple refresh if layout changes fail
              const originalText = textNode.characters;
              textNode.characters = originalText + ' ';
              textNode.characters = originalText;
            }
          } else {
            // Faster method that simulates double-clicking (may reset inline styles)
            const originalText = textNode.characters;
            textNode.characters = originalText + ' ';
            textNode.characters = originalText;
          }
          
          refreshedCount++;
        } catch (error) {
          console.warn(`Could not refresh text node: ${error}`);
        }
      }
      
      // Send result back to UI
      figma.ui.postMessage({
        type: 'refresh-complete',
        count: refreshedCount,
        stylesPreserved: preserveStyles
      });
      
    } catch (error) {
      figma.ui.postMessage({
        type: 'refresh-error',
        error: error.message
      });
    }
  }
  
  if (msg.type === 'close') {
    figma.closePlugin();
  }
};
